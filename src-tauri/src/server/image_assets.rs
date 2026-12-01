use super::*;

pub(super) async fn serve(ctx: Arc<Context>, token: String, id: String) -> Response {
    let allowed = || !ctx.stopped() && ctx.pairing.lock().unwrap().device(&token)
        .is_some_and(|device| device.permissions.input || device.permissions.text);
    if !allowed() { return error(StatusCode::FORBIDDEN, "此设备没有遥控或文字权限"); }
    if !crate::image_assets::valid_id(&id) { return error(StatusCode::BAD_REQUEST, "图片素材标识无效"); }
    let Ok(_permit) = ctx.hub_layout_slots.clone().try_acquire_owned() else {
        return error(StatusCode::SERVICE_UNAVAILABLE, "图片素材读取繁忙，请稍后重试");
    };
    let store = ctx.store.lock().unwrap().hub.clone();
    let loaded = tokio::task::spawn_blocking(move || store.lock().unwrap().image_assets.read(&id)).await;
    if !allowed() { return error(StatusCode::FORBIDDEN, "连接已失效"); }
    match loaded {
        Ok(Ok(asset)) => (
            [(axum::http::header::CONTENT_TYPE, asset.info.mime),
             (axum::http::header::CACHE_CONTROL, "no-store".into()),
             (axum::http::header::X_CONTENT_TYPE_OPTIONS, "nosniff".into())],
            axum::body::Body::from(asset.bytes),
        ).into_response(),
        _ => error(StatusCode::NOT_FOUND, "图片素材不存在或无法读取，请重新导入"),
    }
}
