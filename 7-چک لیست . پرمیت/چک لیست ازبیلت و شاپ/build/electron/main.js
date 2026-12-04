const { app, BrowserWindow, session, dialog, shell, screen, Menu } = require("electron");
const path = require("path");

const APP_TITLE = "چک لیست ازبیلت و نقشه‌های شاپ";

// محل ذخیره داده‌ها (localStorage) — قابل پشتیبان‌گیری و قابل حذف
try {
  app.setPath("userData", path.join(app.getPath("appData"), "AsBuiltChecklist"));
} catch (e) {
  // اگر مسیر قابل تنظیم نبود، Electron از مسیر پیش‌فرض خودش استفاده می‌کند
}

function createWindow() {
  const wa = screen.getPrimaryDisplay().workAreaSize;
  const win = new BrowserWindow({
    width: Math.min(1500, Math.max(1040, wa.width - 80)),
    height: Math.min(980, Math.max(660, wa.height - 80)),
    minWidth: 1000,
    minHeight: 640,
    title: APP_TITLE,
    backgroundColor: "#0B1015",
    autoHideMenuBar: true,
    show: false,
    icon: path.join(__dirname, "assets", "icon.ico"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });

  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, "renderer", "index.html"));
  win.once("ready-to-show", () => win.show());

  // عنوان پنجره ثابت بماند
  win.on("page-title-updated", (e) => {
    e.preventDefault();
    win.setTitle(APP_TITLE);
  });

  // لینک‌های خارجی در مرورگر پیش‌فرض باز شوند، نه داخل اپ
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(() => {
  // منوی مخفی: میان‌برهای ویرایش (Ctrl+C/V/A) و بزرگ‌نمایی فعال بمانند
  const menu = Menu.buildFromTemplate([
    { label: "ویرایش", role: "editMenu" },
    {
      label: "نما",
      submenu: [
        { role: "resetZoom", label: "اندازه اصلی" },
        { role: "zoomIn", label: "بزرگ‌تر" },
        { role: "zoomOut", label: "کوچک‌تر" },
        { type: "separator" },
        { role: "togglefullscreen", label: "تمام‌صفحه" }
      ]
    }
  ]);
  Menu.setApplicationMenu(menu);

  // ذخیره خروجی اکسل و پشتیبان JSON با پنجره «ذخیره در»
  session.defaultSession.on("will-download", (event, item) => {
    const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    const name = item.getFilename() || "export";
    const ext = (name.split(".").pop() || "").toLowerCase();
    const filters =
      ext === "json"
        ? [{ name: "پشتیبان JSON", extensions: ["json"] }]
        : [{ name: "فایل اکسل", extensions: ["xls", "xlsx"] }];

    const target = dialog.showSaveDialogSync(win, {
      title: "ذخیره خروجی",
      defaultPath: path.join(app.getPath("downloads"), name),
      filters
    });

    if (target) item.setSavePath(target);
    else item.cancel();
  });

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => app.quit());
