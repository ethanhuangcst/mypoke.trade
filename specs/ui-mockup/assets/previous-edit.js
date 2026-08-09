(function () {
  var panel = document.getElementById("previous-panel");
  if (!panel) return;

  var otherRadio = panel.querySelector('input[name="reason"][value="other"]');
  var otherText = document.getElementById("reason-other-text");
  var chips = panel.querySelectorAll(".reason-chip input[name='reason']");

  function syncOtherField() {
    if (!otherText || !otherRadio) return;
    var isOther = otherRadio.checked;
    otherText.disabled = !isOther;
    if (!isOther) otherText.value = "";
    if (isOther) otherText.focus();
  }

  chips.forEach(function (radio) {
    radio.addEventListener("change", syncOtherField);
  });

  syncOtherField();
})();
