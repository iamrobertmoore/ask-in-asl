// Ask in ASL: one script tag puts the button on any page, where the tag is.
// <script src="https://ask-in-asl.vercel.app/button.js" data-button="shp_..." async></script>
// It is a plain link in a shadow root: no cookies, no tracking, nothing sent until the customer opens it.
(function () {
  var tag = document.currentScript;
  if (!tag) return;
  var id = tag.getAttribute("data-button") || "demo";
  if (!/^(demo|shp_[\w-]{16})$/.test(id)) return;
  var host = document.createElement("span");
  var root = host.attachShadow({ mode: "open" });
  var style = document.createElement("style");
  style.textContent =
    "a{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:.6em;min-height:56px;max-width:100%;" +
    "padding:.5em 1.4em;border-radius:999px;background:#f2a541;color:#16404a;font:800 1.125rem/1.2 system-ui,sans-serif;" +
    "text-decoration:none}a:hover{background:#f7bd6b}a:focus-visible{outline:3px solid #16404a;outline-offset:3px}" +
    "svg{flex:none;width:1.6em;height:1.6em}" +
    "small{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}";
  var a = document.createElement("a");
  a.href = new URL("/ask?shop=" + encodeURIComponent(id), tag.src).href;
  a.target = "_blank";
  a.rel = "noopener";
  a.innerHTML =
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M6 26V14.5a2 2 0 0 1 4 0V19M10 19v-8.5a2 2 0 0 1 4 0V18M6 26c0-2 1.5-3 3.5-3h2.5"/>' +
    '<path d="M26 26V14.5a2 2 0 0 0-4 0V19M22 19v-8.5a2 2 0 0 0-4 0V18M26 26c0-2-1.5-3-3.5-3H20"/>' +
    '<path d="M14 6.5c1.2-.8 2.8-.8 4 0"/></svg>Ask in ASL<small> (opens in a new tab)</small>';
  root.append(style, a);
  tag.after(host);
})();
