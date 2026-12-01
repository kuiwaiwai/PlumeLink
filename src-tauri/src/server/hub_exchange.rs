use super::*;
pub(super) async fn serve(
    ctx: Arc<Context>,
    token: String,
    owner: String,
    request: Request,
) -> Response {
    let allowed = || {
        !ctx.stopped()
            && ctx
                .pairing
                .lock()
                .unwrap()
                .device(&token)
                .is_some_and(|d| d.permissions.input || d.permissions.text)
    };
    if !allowed() {
        return error(StatusCode::FORBIDDEN, "此设备没有遥控或文字权限");
    }
    let Ok(_permit) = ctx.hub_layout_slots.clone().try_acquire_owned() else {
        return error(
            StatusCode::SERVICE_UNAVAILABLE,
            "HuB 方案读取繁忙，请稍后重试",
        );
    };
    let hub = ctx.store.lock().unwrap().hub.clone();
    let exchange = hub.lock().unwrap().exchange.clone();
    let path = request.uri().path().to_owned();
    let method = request.method().clone();
    if path == "/api/hub/exchange" && method == Method::GET {
        let count = request
            .headers()
            .get("x-hub-plan-count")
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.parse().ok())
            .unwrap_or(0);
        return json(
            StatusCode::OK,
            exchange.lock().unwrap().tasks(&owner, count),
        );
    }
    let parts: Vec<_> = path.trim_matches('/').split('/').collect();
    if parts.len() < 5 || parts[3].len() != 16 {
        return error(StatusCode::NOT_FOUND, "方案传输已结束，请重新选择设备。");
    }
    let job = parts[3].to_string();
    let Some(job_owner) = exchange.lock().unwrap().owner(&job).map(str::to_owned) else {
        return error(StatusCode::NOT_FOUND, "方案传输已结束，请重新选择设备。");
    };
    if job_owner != owner {
        return error(StatusCode::FORBIDDEN, "此设备无权访问该方案传输");
    }
    let query = request.uri().query().unwrap_or("").to_string();
    let content = request
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();
    let limit = if parts[4] == "catalog" {
        crate::hub_layout::MAX_BYTES
    } else {
        256 * 1024
    };
    let bytes =
        match tokio::time::timeout(Duration::from_secs(8), to_bytes(request.into_body(), limit))
            .await
        {
            Ok(Ok(bytes)) => bytes,
            _ => return error(StatusCode::BAD_REQUEST, "请求过大或读取超时"),
        };
    if !allowed() {
        return error(StatusCode::FORBIDDEN, "连接已失效");
    }
    let result = if method == Method::POST
        && parts[4] == "catalog"
        && parts.len() == 5
        && content == "application/json"
    {
        match serde_json::from_slice::<crate::hub_layout::Library>(&bytes) {
            Ok(library) => exchange.lock().unwrap().catalog(&job, &owner, library),
            Err(_) => Err("HuB 方案超出限制或包含无效内容".into()),
        }
    } else if method == Method::POST
        && parts[4] == "error"
        && parts.len() == 5
        && content == "application/json"
    {
        let message = serde_json::from_slice::<serde_json::Value>(&bytes)
            .ok()
            .and_then(|v| v["message"].as_str().map(str::to_owned))
            .unwrap_or_else(|| "手机方案传输失败，请重试。".into());
        exchange.lock().unwrap().fail(&job, &owner, message)
    } else if method == Method::PUT
        && parts.len() == 7
        && parts[4] == "asset"
        && content == "application/octet-stream"
    {
        let value = |name: &str| {
            query
                .split('&')
                .filter_map(|pair| pair.split_once('='))
                .find(|(key, _)| *key == name)
                .and_then(|(_, v)| v.parse::<usize>().ok())
        };
        let (Some(offset), Some(size)) = (value("offset"), value("size")) else {
            return error(StatusCode::BAD_REQUEST, "方案素材分块无效");
        };
        let asset = crate::hub_exchange::AssetKey {
            kind: parts[5].into(),
            id: parts[6].into(),
        };
        let result = tokio::task::spawn_blocking(move || {
            let received = exchange
                .lock()
                .unwrap()
                .chunk(&job, &owner, asset, offset, size, &bytes);
            let complete = match received {
                Ok(value) => value,
                Err(message) => {
                    let _ = exchange.lock().unwrap().fail(&job, &owner, message.clone());
                    return Err(message);
                }
            };
            if let Some((asset, bytes)) = complete {
                let stored = {
                    let mut store = hub.lock().unwrap();
                    if asset.kind == "image" {
                        store.image_assets.put_bytes(bytes).map(|_| ())
                    } else {
                        store.pet_assets.put_bytes(bytes).map(|_| ())
                    }
                };
                if let Err(message) = stored {
                    let _ = exchange.lock().unwrap().fail(&job, &owner, message.clone());
                    return Err(message);
                }
                exchange.lock().unwrap().accepted(&job, asset)?;
            }
            Ok(())
        })
        .await;
        match result {
            Ok(value) => value,
            Err(_) => Err("手机方案传输失败，请重试。".into()),
        }
    } else {
        Err("方案传输请求无效".into())
    };
    match result {
        Ok(()) => json(StatusCode::OK, serde_json::json!({"ok":true})),
        Err(message) => error(StatusCode::BAD_REQUEST, &message),
    }
}
