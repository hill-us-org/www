(function () {
  var youtubeId = /^[A-Za-z0-9_-]{11}$/;
  var links = document.querySelectorAll("a[data-embed]");
  for (var i = 0; i < links.length; i += 1) {
    var link = links[i];
    if (!(link instanceof HTMLAnchorElement)) continue;
    link.addEventListener("click", function (event) {
      var anchor = event.currentTarget;
      if (!(anchor instanceof HTMLAnchorElement)) return;
      var id = anchor.dataset.embed || "";
      var title = anchor.dataset.title || "YouTube video";
      if (!youtubeId.test(id)) return;
      event.preventDefault();
      var frame = document.createElement("iframe");
      frame.title = title;
      frame.allow =
        "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.tabIndex = -1;
      frame.addEventListener("load", function () {
        window.requestAnimationFrame(function () {
          frame.focus();
        });
      });
      anchor.replaceWith(frame);
      frame.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0";
    });
  }
})();
