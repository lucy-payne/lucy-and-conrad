const event = new URL(location.href).searchParams.get("event");
for (const anchor of document.querySelectorAll("[data-home], [data-privacy]")) {
  const target = new URL(anchor.hasAttribute("data-privacy") ? "./privacy.html" : "./",location.href);
  if (event) target.searchParams.set("event",event);
  anchor.href=target.toString();
}
