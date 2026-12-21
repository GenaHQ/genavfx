/** Poll asynchronously to avoid stalling the CPU on the current frame. */
export class GpuTimer {
	private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
	private query: WebGLQuery | null = null;
	private active = false;
	ms: number | null = null;

	constructor(private gl: WebGL2RenderingContext) {
		this.ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
	}

	begin() {
		const { gl, ext } = this;
		if (!ext) return;
		if (gl.isContextLost()) {
			this.query = null;
			this.ms = null;
			return;
		}
		const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
		if (disjoint) this.ms = null;
		if (this.query) {
			if (!disjoint) {
				if (!gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE))
					return;
				this.ms = gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6;
			}
			gl.deleteQuery(this.query);
		}
		this.query = gl.createQuery();
		if (!this.query) return;
		gl.beginQuery(ext.TIME_ELAPSED_EXT, this.query);
		this.active = true;
	}

	end() {
		if (!this.active || !this.ext) return;
		this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
		this.active = false;
	}

	dispose() {
		if (this.query) this.gl.deleteQuery(this.query);
		this.query = null;
	}
}
