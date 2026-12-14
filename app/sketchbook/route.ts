// The asset host handles /sketchbook/ and its files. Requests to the
// unslashed address with a query reach the studio Worker instead.
export function GET(request: Request) {
  const url = new URL(request.url);
  url.pathname = "/sketchbooks";
  return Response.redirect(url, 307);
}
