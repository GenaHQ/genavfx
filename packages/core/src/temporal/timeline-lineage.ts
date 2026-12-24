/** Branches that lead to the present course of a run, each with the last tick that still belongs to it. */
export class TimelineLineage {
	private readonly path: { branch: number; until: number }[] = [
		{ branch: 0, until: Number.POSITIVE_INFINITY },
	];

	/** Branch that is running now. */
	get current(): number {
		return this.path[this.path.length - 1].branch;
	}
	/** Start again with one branch. */
	reset(branch: number): void {
		this.path.length = 0;
		this.path.push({ branch, until: Number.POSITIVE_INFINITY });
	}
	/** Whether what a branch did at a tick is part of the present course. */
	includes(branch: number, tick: number): boolean {
		return this.path.some(
			(part) => part.branch === branch && tick <= part.until,
		);
	}
	/**
	 * Leave the current branch after a tick.
	 * @throws RangeError for a branch that is already part of the course.
	 */
	fork(branch: number, tick: number): void {
		if (!Number.isInteger(branch))
			throw RangeError("branch must be an integer");
		if (this.path.some((part) => part.branch === branch))
			throw RangeError(`Branch ${branch} was already left`);
		for (const part of this.path) part.until = Math.min(part.until, tick);
		this.path.push({ branch, until: Number.POSITIVE_INFINITY });
	}
}
