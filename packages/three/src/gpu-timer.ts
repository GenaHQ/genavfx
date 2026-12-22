/** Poll asynchronously to avoid stalling the CPU on the current frame. */
export class GpuTimer {
	private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
	private query: WebGLQuery | null = null;
	private active = false;
	/** Last completed GPU time in milliseconds, or null when none is available. */
	ms: number | null = null;
	private frame = 0;
	private issued = 0;
	// A result may arrive several frames later. Consumers can reject warm-up queries.
	/** One-based `begin` count of the frame measured by `ms`, or 0 before the first result. */
	completedFrame = 0;

	/** Timing stays disabled when the context lacks `EXT_disjoint_timer_query_webgl2`. */
	constructor(private gl: WebGL2RenderingContext) {
		this.ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
	}

	/** Collect a finished query and start a new one unless an earlier query is still pending. */
	begin() {
		this.frame++;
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
				this.completedFrame = this.issued;
				this.ms = gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6;
			}
			gl.deleteQuery(this.query);
		}
		this.query = gl.createQuery();
		if (!this.query) return;
		gl.beginQuery(ext.TIME_ELAPSED_EXT, this.query);
		this.issued = this.frame;
		this.active = true;
	}

	/** End the query started by `begin`. Does nothing if none was started. */
	end() {
		if (!this.active || !this.ext) return;
		this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
		this.active = false;
	}

	/** Delete the outstanding query. */
	dispose() {
		if (this.query) this.gl.deleteQuery(this.query);
		this.query = null;
	}
}
