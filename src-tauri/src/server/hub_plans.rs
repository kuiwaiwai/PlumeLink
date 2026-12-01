use super::*;
fn allowed(ctx: &Context, token: &str) -> bool {
    !ctx.stopped()
        && ctx
            .pairing
            .lock()
            .unwrap()
            .device(token)
            .is_some_and(|d| d.permissions.input || d.permissions.text)
}
pub(super) async fn serve(
    ctx: Arc<Context>,
    token: String,
    owner: String,
    request: Request,
) -> Response {
    if !allowed(&ctx, &token) {
        return error(StatusCode::FORBIDDEN, "此设备没有遥控或文字权限");
    }
    let Ok(_permit) = ctx.hub_layout_slots.clone().try_acquire_owned() else {
        return error(
            StatusCode::SERVICE_UNAVAILABLE,
            "HuB 方案读取繁忙，请稍后重试",
        );
    };
    let store = ctx.store.lock().unwrap().hub.clone();
    if request.method() == Method::GET {
        let etag = request
            .headers()
            .get("if-none-match")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .to_string();
        let loaded = tokio::task::spawn_blocking(move || store.lock().unwrap().read_published()).await;
        if !allowed(&ctx, &token) {
            return error(StatusCode::FORBIDDEN, "连接已失效");
        }
        return match loaded {
            Ok(Ok(library)) => {
                let tag = format!("\"hub-{}\"", library.revision);
                if etag == tag {
                    (StatusCode::NOT_MODIFIED, [("etag", tag)]).into_response()
                } else {
                    let mut response = json(StatusCode::OK, serde_json::to_value(library).unwrap());
                    response.headers_mut().insert("etag", tag.parse().unwrap());
                    response
                }
            }
            _ => error(
                StatusCode::INTERNAL_SERVER_ERROR,
                "HuB 方案文件无法读取，原文件已保留",
            ),
        };
    }
    if request
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        != Some("application/json")
    {
        return error(StatusCode::UNSUPPORTED_MEDIA_TYPE, "需要 JSON");
    }
    let bytes = match tokio::time::timeout(
        Duration::from_secs(5),
        to_bytes(request.into_body(), 257_024),
    )
    .await
    {
        Ok(Ok(bytes)) => bytes,
        _ => return error(StatusCode::BAD_REQUEST, "请求过大或读取超时"),
    };
    #[derive(serde::Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Import {
        name: String,
        document: serde_json::Value,
    }
    let body = match serde_json::from_slice::<Import>(&bytes) {
        Ok(body) => body,
        Err(_) => return error(StatusCode::BAD_REQUEST, "HuB 方案无效"),
    };
    if !allowed(&ctx, &token) {
        return error(StatusCode::FORBIDDEN, "连接已失效");
    }
    match tokio::task::spawn_blocking(move || {
        let mut store=store.lock().unwrap();
        let (_,id)=store.import(&owner, body.name, body.document)?;
        store.read_published().map(|library|(library,id))
    })
    .await
    {
        Ok(Ok((library, id))) => json(
            StatusCode::OK,
            serde_json::json!({"library":library,"selected":id}),
        ),
        Ok(Err(message)) => error(StatusCode::CONFLICT, &message),
        Err(_) => error(StatusCode::INTERNAL_SERVER_ERROR, "HuB 操作未能完成"),
    }
}
