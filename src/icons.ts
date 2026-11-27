// icons.ts
//
// The formatting icons Joplin already shows in its Rich Text editor (TinyMCE
// 6.8.5 default icon pack, MIT licence), so the new buttons match the style
// of the built-in ones. The paths are unchanged; only width/height were
// swapped for a viewBox and TinyMCE's class attributes removed. They are used
// as CSS masks, so they take the toolbar's theme colour.

export const STRIKETHROUGH_SVG =
	"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><g fill-rule='evenodd'><path d='M15.6 8.5c-.5-.7-1-1.1-1.3-1.3-.6-.4-1.3-.6-2-.6-2.7 0-2.8 1.7-2.8 2.1 0 1.6 1.8 2 3.2 2.3 4.4.9 4.6 2.8 4.6 3.9 0 1.4-.7 4.1-5 4.1A6.2 6.2 0 0 1 7 16.4l1.5-1.1c.4.6 1.6 2 3.7 2 1.6 0 2.5-.4 3-1.2.4-.8.3-2-.8-2.6-.7-.4-1.6-.7-2.9-1-1-.2-3.9-.8-3.9-3.6C7.6 6 10.3 5 12.4 5c2.9 0 4.2 1.6 4.7 2.4l-1.5 1.1Z'/><path d='M5 11h14a1 1 0 0 1 0 2H5a1 1 0 0 1 0-2Z' fill-rule='nonzero'/></g></svg>";

export const UNDERLINE_SVG =
	"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M16 5c.6 0 1 .4 1 1v5.5a4 4 0 0 1-.4 1.8l-1 1.4a5.3 5.3 0 0 1-5.5 1 5 5 0 0 1-1.6-1c-.5-.4-.8-.9-1.1-1.4a4 4 0 0 1-.4-1.8V6c0-.6.4-1 1-1s1 .4 1 1v5.5c0 .3 0 .6.2 1l.6.7a3.3 3.3 0 0 0 2.2.8 3.4 3.4 0 0 0 2.2-.8c.3-.2.4-.5.6-.8l.2-.9V6c0-.6.4-1 1-1ZM8 17h8c.6 0 1 .4 1 1s-.4 1-1 1H8a1 1 0 0 1 0-2Z' fill-rule='evenodd'/></svg>";

export const HIGHLIGHT_SVG =
	"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><g fill-rule='evenodd'><path d='M3 18h18v3H3z'/><path fill-rule='nonzero' d='M7.7 16.7H3l3.3-3.3-.7-.8L10.2 8l4 4.1-4 4.2c-.2.2-.6.2-.8 0l-.6-.7-1.1 1.1zm5-7.5L11 7.4l3-2.9a2 2 0 0 1 2.6 0L18 6c.7.7.7 2 0 2.7l-2.9 2.9-1.8-1.8-.5-.6'/></g></svg>";

export const SUPERSCRIPT_SVG =
	"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M15 9.4 10.4 14l4.6 4.6-1.4 1.4L9 15.4 4.4 20 3 18.6 7.6 14 3 9.4 4.4 8 9 12.6 13.6 8 15 9.4Zm5.9 1.6h-5v-1l1-.8 1.7-1.6c.3-.5.5-.9.5-1.3 0-.3 0-.5-.2-.7-.2-.2-.5-.3-.9-.3l-.8.2-.7.4-.4-1.2c.2-.2.5-.4 1-.5.3-.2.8-.2 1.2-.2.8 0 1.4.2 1.8.6.4.4.6 1 .6 1.6 0 .5-.2 1-.5 1.5l-1.3 1.4-.6.5h2.6V11Z' fill-rule='nonzero'/></svg>";

export const SUBSCRIPT_SVG =
	"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='m10.4 10 4.6 4.6-1.4 1.4L9 11.4 4.4 16 3 14.6 7.6 10 3 5.4 4.4 4 9 8.6 13.6 4 15 5.4 10.4 10ZM21 19h-5v-1l1-.8 1.7-1.6c.3-.4.5-.8.5-1.2 0-.3 0-.6-.2-.7-.2-.2-.5-.3-.9-.3a2 2 0 0 0-.8.2l-.7.3-.4-1.1 1-.6 1.2-.2c.8 0 1.4.3 1.8.7.4.4.6.9.6 1.5s-.2 1.1-.5 1.6a8 8 0 0 1-1.3 1.3l-.6.6h2.6V19Z' fill-rule='nonzero'/></svg>";
