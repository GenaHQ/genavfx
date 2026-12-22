import * as T from "three";

export function cinemaFocus(renderer: T.WebGLRenderer) {
	const target = new T.WebGLRenderTarget(1, 1, {
		depthTexture: new T.DepthTexture(1, 1),
	});
	const size = new T.Vector2();
	const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	const uniforms = {
		image: { value: target.texture },
		depthMap: { value: target.depthTexture },
		size: { value: size },
		focus: { value: 0 },
		amount: { value: 0 },
		near: { value: 0.1 },
		far: { value: 80 },
	};
	const quad = new T.Mesh(
		new T.PlaneGeometry(2, 2),
		new T.ShaderMaterial({
			uniforms,
			depthTest: false,
			depthWrite: false,
			vertexShader:
				"varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
			fragmentShader: `varying vec2 v;
 uniform sampler2D image,depthMap;
 uniform float near,far,focus,amount;
 uniform vec2 size;
 float distanceAt(vec2 pos){return near*far/(far-texture2D(depthMap,pos).r*(far-near));}
 void main(){
 float z=distanceAt(v);
 float blur=smoothstep(.08,.47,abs(z-focus)/max(.1,focus))*amount;
 vec3 color=texture2D(image,v).rgb;
 float total=1.;
 if(blur>.005){
 for(int i=0;i<16;i++){
 float a=float(i)*2.4;
 vec2 q=v+vec2(cos(a),sin(a))*sqrt(float(i)+1.)*blur*2./size;
 float w=smoothstep(-1.,0.,distanceAt(q)-z);
 color+=texture2D(image,q).rgb*w;
 total+=w;
 }}
 gl_FragColor=vec4(color/total,1.);
 #include <colorspace_fragment>
 }`,
		}),
	);
	return {
		render(scene: T.Scene, view: T.PerspectiveCamera, depth: number) {
			if (depth <= 0.001) {
				renderer.render(scene, view);
				return;
			}
			renderer.getDrawingBufferSize(size);
			target.setSize(size.x, size.y);
			uniforms.near.value = view.near;
			uniforms.far.value = view.far;
			uniforms.focus.value = view.userData.focusDistance;
			uniforms.amount.value = depth;
			renderer.setRenderTarget(target);
			try {
				renderer.render(scene, view);
			} finally {
				renderer.setRenderTarget(null);
			}
			renderer.render(quad, screen);
		},
		dispose() {
			target.dispose();
			quad.geometry.dispose();
			quad.material.dispose();
		},
	};
}
