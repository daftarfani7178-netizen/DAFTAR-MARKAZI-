const { app, BrowserWindow, session, dialog, shell, screen } = require("electron");
const path = require("path");

const APP_TITLE = "چک لیست نظارت کارگاهی — ابنیه";

function createWindow() {
  const wa = screen.getPrimaryDisplay().workAreaSize;
  const win = new BrowserWindow({
    width: Math.min(1440, Math.max(980, wa.width - 80)),
    height: Math.min(950, Math.max(620, wa.height - 80)),
    minWidth: 980,
    minHeight: 620,
    title: APP_TITLE,
    backgroundColor: "#E9EDF5",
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

  // keep the window title fixed (the page may override it)
  win.on("page-title-updated", (e) => {
    e.preventDefault();
    win.setTitle(APP_TITLE);
  });

  // external links -> default browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(() => {
  // save-as dialog for the Excel export
  session.defaultSession.on("will-download", (event, item) => {
    const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    const suggested = path.join(app.getPath("downloads"), item.getFilename());
    const target = dialog.showSaveDialogSync(win, {
      title: "ذخیره خروجی اکسل",
      defaultPath: suggested,
      filters: [{ name: "Excel Workbook", extensions: ["xlsx"] }]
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
