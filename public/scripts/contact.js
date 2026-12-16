(function () {
  var form = document.querySelector("form");
  if (!(form instanceof HTMLFormElement)) return;
  var formStatus = document.querySelector("#form-status");
  var submitButton = form.querySelector("button[type='submit']");
  if (!(formStatus instanceof HTMLElement) || !(submitButton instanceof HTMLButtonElement)) return;

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var tokenField = form.querySelector("input[name='cf-turnstile-response']");
    var token = tokenField instanceof HTMLInputElement ? tokenField.value.trim() : "";
    var turnstile = window.turnstile;
    if (token === "" && turnstile) {
      setStatus(formStatus, "Complete the spam check, then send the message.", "error");
      return;
    }
    submitButton.disabled = true;
    setStatus(formStatus, "Sending…", "pending");
    fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
    })
      .then(function (response) {
        return response.json().then(
          function (data) {
            return { response: response, data: data };
          },
          function () {
            return { response: response, data: null };
          },
        );
      })
      .then(function (result) {
        var data = result.data;
        var message =
          data && typeof data.message === "string"
            ? data.message
            : "Your message could not be sent. Please try again later.";
        if (result.response.ok && data && data.ok === true) {
          setStatus(formStatus, message, "success");
          form.reset();
          if (turnstile && typeof turnstile.reset === "function") turnstile.reset();
        } else {
          setStatus(formStatus, message, "error");
          if (turnstile && typeof turnstile.reset === "function") turnstile.reset();
        }
      })
      .catch(function () {
        setStatus(formStatus, "Your message could not be sent. Please try again later.", "error");
      })
      .then(function () {
        submitButton.disabled = false;
      });
  });
})();

function setStatus(element, message, state) {
  element.textContent = message;
  element.dataset.state = state;
}
