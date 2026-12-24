// Library pictures of the sculpted ultimates, taken in the Studio preview.
const files = import.meta.glob<string>("./previews/summons/*.jpg", {
	eager: true,
	query: "?inline",
	import: "default",
});

/** Inline pictures by the id of the effect, which is also the name of the file. */
export const summonPictures: Record<string, string> = Object.fromEntries(
	Object.entries(files).map(([path, picture]) => [
		path.slice(path.lastIndexOf("/") + 1, -4),
		picture,
	]),
);
