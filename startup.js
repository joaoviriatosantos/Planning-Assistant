'use strict';

// ---------- Wire up ----------

document.getElementById('add-sprint').addEventListener('click', () => sprintForm(null));
document.getElementById('add-epic').addEventListener('click', () => epicForm(null));
document.getElementById('add-story').addEventListener('click', () => storyForm(null));
document.getElementById('add-product').addEventListener('click', () => productForm(null));
document.getElementById('empty-sprint').addEventListener('click', () => sprintForm(null));
document.getElementById('empty-epic').addEventListener('click', () => epicForm(null));
document.getElementById('demo').addEventListener('click', loadDemo);
document.getElementById('settings').addEventListener('click', settingsForm);
document.getElementById('export').addEventListener('click', exportData);
const importInput = document.getElementById('import-file');
document.getElementById('import').addEventListener('click', () => importInput.click());
importInput.addEventListener('change', () => {
  if (importInput.files[0]) importData(importInput.files[0]);
  importInput.value = '';
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});
document.getElementById('plan-file').addEventListener('click', planFileClicked);
window.addEventListener('focus', checkPlanFile);
window.addEventListener('resize', () => document.querySelectorAll('.story-row').forEach(layoutMarkers));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkPlanFile();
});

if (storageBlocked) {
  lockStorage(storageBlocked);
} else {
  render();
  initPlanFile();
}
