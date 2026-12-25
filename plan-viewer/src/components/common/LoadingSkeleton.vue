<!-- `index.html` shows the same markup before the app has started. The styles are in `loading.css`. -->
<template>
  <div class="loading-skeleton" role="status">
    <p class="loading-skeleton__label">Loading…</p>
    <div class="loading-skeleton__title" aria-hidden="true"></div>
    <div class="loading-skeleton__cards" aria-hidden="true">
      <div class="loading-skeleton__card"></div>
      <div class="loading-skeleton__card"></div>
      <div class="loading-skeleton__card"></div>
    </div>
    <p class="loading-skeleton__hint">
      This is taking longer than usual. <a href="">Reload the page</a>
    </p>
  </div>
</template>
