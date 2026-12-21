struct Light {
    @builtin(position) clip: vec4f,
    @location(0) rgba: vec4f,
    @location(1) uv: vec2f,
    @location(2) @interpolate(flat) kind: f32,
}

@vertex
fn project(@location(0) point: vec4f, @location(1) tint: vec4f,
           @location(2) kind_u: vec2f) -> Light {
    // 7.5 × 6.25 world units match the browser comparison's 0.8 scale.
    let clip = vec4f(point.xy / vec2f(3.75, 3.125), (9.9 - point.z) / 99.9, 1);
    return Light(clip, tint, vec2f(kind_u.y, point.w), kind_u.x);
}

@vertex
fn billboard(@location(0) point: vec4f, @location(1) tint: vec4f,
             @builtin(vertex_index) index: u32) -> Light {
    let corners = array<vec2f,6>(vec2f(-1,-1), vec2f(1,-1), vec2f(1,1),
                                 vec2f(-1,-1), vec2f(1,1), vec2f(-1,1));
    let uv = corners[index];
    let pos = point.xy + uv * point.w;
    let clip = vec4f(pos / vec2f(3.75, 3.125), (9.9 - point.z) / 99.9, 1);
    return Light(clip, tint, uv, 0.0);
}

@fragment
fn luminous(v: Light) -> @location(0) vec4f {
    var weight: f32;
    if v.kind == 0.0 {
        let r2 = dot(v.uv, v.uv);
        weight = exp(-23.0 * r2) + 0.26 * exp(-5.0 * r2);
    } else {
        let d = abs(v.uv.y);
        let fade = smoothstep(0.0, 0.05, min(v.uv.x, 1.0 - v.uv.x));
        let profile = exp(-10.0 * d * d) + 0.42 * (1.0 - smoothstep(0.0, 1.0, d));
        weight = profile * select(fade, 1.0, v.kind == 2.0);
    }
    // The preview blends after encoding its linear packet colors.
    let rgb = v.rgba.rgb;
    let encoded = select(1.055 * pow(rgb, vec3f(0.41666)) - 0.055, rgb * 12.92,
                         rgb <= vec3f(0.0031308));
    return vec4f(encoded, clamp(weight * v.rgba.a, 0.0, 1.0));
}
