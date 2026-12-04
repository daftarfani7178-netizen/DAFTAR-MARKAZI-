(function (global) {
  'use strict';
  const key = 'technical-office-theme';
  const labels = { field: 'کارگاهی', plan: 'نقشه‌خوانی', paper: 'روشن' };

  global.officeTheme = function () {
    const picker = document.createElement('select');
    picker.id = 'officeTheme';
    picker.setAttribute('aria-label', 'تم رابط کاربری');
    picker.title = 'تم رابط کاربری';
    for (const [value, label] of Object.entries(labels)) picker.add(new Option(label, value));

    let saved;
    try { saved = localStorage.getItem(key); } catch (error) { /* Storage can be disabled. */ }
    picker.value = Object.hasOwn(labels, saved) ? saved : 'field';
    document.documentElement.dataset.theme = picker.value;
    picker.addEventListener('change', () => {
      document.documentElement.dataset.theme = picker.value;
      try { localStorage.setItem(key, picker.value); } catch (error) { /* Theme still applies to this page. */ }
    });
    document.querySelector('.topbar-actions').append(picker);
  };
})(window);
