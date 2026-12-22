// Triggers a browser download of a URL under the given file name.
export function download(name: string, url: string) {
	const a = document.createElement("a");
	a.href = url;
	a.download = name;
	a.click();
}
