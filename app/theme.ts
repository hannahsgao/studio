export const themePreference = "hannahgao.theme";

// Restore the visitor's choice before the page paints. Light is the fallback
// for new visitors and browsers that block storage.
export const restoreTheme = `try {
  if (localStorage.getItem("${themePreference}") === "dark") {
    document.documentElement.dataset.theme = "dark";
  }
} catch {}`;
