/* ================= Running as the iPhone / iPad app (Capacitor) =================
   In a browser none of this does anything. Inside the app every game file is bundled on the device,
   so there is no service worker; saves are also copied into the app's own storage (iOS can clear a
   web view's storage when the phone is low on space), and the report card PDF goes out through the
   share sheet (Save to Files, AirDrop, email, print), because a web "download" does nothing in an app. */
const NATIVE = (() => { try { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (_) { return false; } })();
(() => {
  if (!NATIVE) return;
  document.documentElement.classList.add("native");
  const t = document.getElementById("smEndCard"); if (t) t.textContent = "SAVE OR SHARE REPORT CARD (PDF)";
  const P = window.Capacitor.Plugins && window.Capacitor.Plugins.Preferences; if (!P) return;
  const KEEP = ["or3story", "orRangers3.settings"];
  const set = Storage.prototype.setItem, del = Storage.prototype.removeItem;
  const had = KEEP.filter((k) => { try { return localStorage.getItem(k) != null; } catch (_) { return false; } }); // before the game has run
  // copies wait until the startup check below is done, so a fresh default can never overwrite a kept save
  let ready = false; const pending = new Map();
  const mirror = (k, v) => { if (!ready) return pending.set(k, v); (v == null ? P.remove({ key: k }) : P.set({ key: k, value: v })).catch(() => {}); };
  Storage.prototype.setItem = function (k, v) { set.call(this, k, v); if (this === window.localStorage && KEEP.includes(k)) mirror(k, String(v)); };
  Storage.prototype.removeItem = function (k) { del.call(this, k); if (this === window.localStorage && KEEP.includes(k)) mirror(k, null); };
  // the web view lost its storage but the app kept a copy: put it back and start over once with it
  Promise.all(KEEP.map((k) => P.get({ key: k }).then((r) => [k, r && r.value]))).then((rows) => {
    let back = false;
    for (const [k, v] of rows) if (v != null && !had.includes(k)) { set.call(localStorage, k, v); pending.delete(k); back = true; }
    if (back && !sessionStorage.getItem("or3restored")) { sessionStorage.setItem("or3restored", "1"); location.reload(); return; }
    ready = true; for (const [k, v] of pending) mirror(k, v); pending.clear();
  }).catch(() => { ready = true; });
})();

/* hand a finished file (a Blob) to the iOS share sheet */
async function nativeShareFile(blob, name, title) {
  const { Filesystem, Share } = window.Capacitor.Plugins;
  const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(blob); });
  const w = await Filesystem.writeFile({ path: name, data: b64, directory: "CACHE" });
  try { await Share.share({ title, url: w.uri, dialogTitle: title }); } catch (_) { /* closed the sheet */ }
}
