use super::*;
fn allowed(ctx: &Context, token: &str) -> bool {
    !ctx.stopped()
        && ctx
            .pairing
            .lock()
            .unwrap()
            .device(token)
            .is_some_and(|d| d.permissions.input)
}
pub(super) fn status(ctx: &Context, token: &str) -> Response {
    if !allowed(ctx, token) {
        return error(StatusCode::FORBIDDEN, "此设备没有遥控权限");
    }
    let mut value = ctx.hub_av.snapshot();
    let item = value["media"]
        .as_object_mut()
        .and_then(|media| media.remove("item"));
    if !allowed(ctx, token) {
        return error(StatusCode::FORBIDDEN, "连接已失效");
    }
    let mut response = json(StatusCode::OK, value);
    if let Some(key) = item
        .as_ref()
        .and_then(|v| v.as_str())
        .and_then(|s| s.parse().ok())
    {
        response.headers_mut().insert("x-plumelink-media-item", key);
    }
    response
        .headers_mut()
        .insert("cache-control", "no-store".parse().unwrap());
    response
}
pub(super) fn artwork(ctx: &Context, token: &str, key: &str) -> Response {
    if !allowed(ctx, token) {
        return error(StatusCode::FORBIDDEN, "此设备没有遥控权限");
    }
    if key.len() != 32
        || !key
            .bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
    {
        return error(StatusCode::BAD_REQUEST, "图片标识无效");
    }
    let Some(art) = ctx.hub_av.artwork(key) else {
        return error(StatusCode::NOT_FOUND, "图片已更新");
    };
    if !allowed(ctx, token) {
        return error(StatusCode::FORBIDDEN, "连接已失效");
    }
    (
        [
            ("content-type", art.mime),
            ("cache-control", "no-store"),
            ("x-content-type-options", "nosniff"),
        ],
        axum::body::Body::from(art.bytes.as_ref().clone()),
    )
        .into_response()
}

pub(super) async fn control(ctx: Arc<Context>, token: String, request: Request) -> Response {
    if let Err(message) = ctx.window_access(&token) {
        return error(StatusCode::FORBIDDEN, &message);
    }
    #[derive(serde::Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Body {
        session: String,
        action: String,
    }
    let item = match request.headers().get("x-plumelink-media-item") {
        None => None,
        Some(value) => match value.to_str() {
            Ok(key)
                if key.len() == 32
                    && key
                        .bytes()
                        .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)) =>
            {
                Some(key.to_owned())
            }
            _ => return error(StatusCode::BAD_REQUEST, "媒体请求无效"),
        },
    };
    let bytes = match tokio::time::timeout(
        Duration::from_secs(2),
        to_bytes(request.into_body(), 256),
    )
    .await
    {
        Ok(Ok(v)) => v,
        _ => return error(StatusCode::BAD_REQUEST, "请求无效"),
    };
    let Ok(body) = serde_json::from_slice::<Body>(&bytes) else {
        return error(StatusCode::BAD_REQUEST, "请求无效");
    };
    if body.session.len() != 32
        || !body
            .session
            .bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
        || !["previous", "next", "playpause", "play", "pause"].contains(&body.action.as_str())
    {
        return error(StatusCode::BAD_REQUEST, "媒体请求无效");
    }
    let current = ctx.clone();
    match ctx
        .hub_av
        .control_item(body.session, item, body.action, move || {
            current.window_access(&token)
        })
        .await
    {
        Ok(()) => json(StatusCode::OK, serde_json::json!({"accepted":true})),
        Err(message) if message == "媒体曲目已改变" || message == "媒体会话已改变" => {
            error(StatusCode::PRECONDITION_FAILED, &message)
        }
        Err(message) => error(StatusCode::CONFLICT, &message),
    }
}
