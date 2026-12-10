using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace WebtoonRPGStudioHost
{
    internal static class Program
    {
        private const string LauncherUrl = "http://127.0.0.1:3848";
        private const string HealthUrl = "http://127.0.0.1:3848/health";
        private const string StopAllUrl = "http://127.0.0.1:3848/api/process/stop-all";
        private const string StartAllUrl = "http://127.0.0.1:3848/api/process/start-all";
        private const string SidecarUrl = "http://127.0.0.1:3847";
        private const string SillyTavernUrl = "http://127.0.0.1:8000";

        private static Process _nodeProc = null;
        private static string _launcherDir = null;
        private static string _logPath = null;
        private static readonly object _logLock = new object();
        private static readonly List<string> _recentLogs = new List<string>();
        private static NotifyIcon _trayIcon = null;
        private static bool _startedNodeByUs = false;

        [STAThread]
        private static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool createdNew = false;
            Mutex instanceMutex = new Mutex(true, "Local\\WebtoonRPGStudioLauncherHostMutex", out createdNew);

            try
            {
                if (!createdNew)
                {
                    if (WaitForHealth(2500))
                    {
                        OpenAppWindow(LauncherUrl);
                    }
                    else
                    {
                        MessageBox.Show(
                            "Webtoon RPG Studio Launcher zaten arka planda başlatılıyor. Birkaç saniye sonra tekrar deneyin.",
                            "Webtoon RPG Studio",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Information
                        );
                    }
                    return;
                }

                _launcherDir = ResolveLauncherDir();
                if (string.IsNullOrEmpty(_launcherDir))
                {
                    MessageBox.Show(
                        "launcher.mjs dosyası bulunamadı.\n\nLütfen kurulum paketindeki tek_tikla_kurulum.cmd dosyasını SillyTavern klasörünüze kurun.",
                        "Webtoon RPG Studio — Kurulum Eksik",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }

                _logPath = Path.Combine(_launcherDir, "launcher-boot.log");

                if (!WaitForHealth(900))
                {
                    string nodeExe = FindNodeExecutable();
                    if (string.IsNullOrEmpty(nodeExe))
                    {
                        MessageBox.Show(
                            "Node.js (node.exe) bulunamadı.\n\nLütfen https://nodejs.org adresinden Node.js 22+ kurun ve bilgisayarı/oturumu yenileyip tekrar başlatın.",
                            "Webtoon RPG Studio — Node.js Eksik",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Error
                        );
                        return;
                    }

                    bool started = StartLauncherNodeProcess(nodeExe, _launcherDir);
                    if (!started)
                    {
                        ShowBootErrorDialog("Launcher Node.js süreci başlatılamadı.");
                        return;
                    }

                    bool healthy = WaitForHealthWithProcessCheck(12000);
                    if (!healthy)
                    {
                        ShowBootErrorDialog("Launcher 3848 portunda yanıt vermedi. Aşağıdaki başlangıç günlüğünü kontrol edin:");
                        StopNodeProcess();
                        return;
                    }
                }

                InitializeTrayIcon();
                OpenAppWindow(LauncherUrl);

                if (_trayIcon != null)
                {
                    _trayIcon.ShowBalloonTip(
                        2500,
                        "Webtoon RPG Studio",
                        "Başlatıcı sistem tepsisinde çalışıyor. Çift tıklayarak pencereyi açabilirsiniz.",
                        ToolTipIcon.Info
                    );
                }

                Application.Run();
            }
            finally
            {
                if (_trayIcon != null)
                {
                    _trayIcon.Visible = false;
                    _trayIcon.Dispose();
                    _trayIcon = null;
                }
                if (createdNew && instanceMutex != null)
                {
                    try { instanceMutex.ReleaseMutex(); } catch { }
                    instanceMutex.Dispose();
                }
            }
        }

        private static string ResolveLauncherDir()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            if (!string.IsNullOrEmpty(baseDir))
            {
                baseDir = baseDir.TrimEnd('\\', '/');
            }
            if (string.IsNullOrEmpty(baseDir))
            {
                baseDir = Environment.CurrentDirectory;
            }

            if (File.Exists(Path.Combine(baseDir, "launcher.mjs")))
            {
                return baseDir;
            }
            string sidecarSub = Path.Combine(baseDir, "sidecar");
            if (File.Exists(Path.Combine(sidecarSub, "launcher.mjs")))
            {
                return sidecarSub;
            }
            string parentDir = Path.GetDirectoryName(baseDir);
            if (!string.IsNullOrEmpty(parentDir))
            {
                if (File.Exists(Path.Combine(parentDir, "launcher.mjs")))
                {
                    return parentDir;
                }
                string parentSidecar = Path.Combine(parentDir, "sidecar");
                if (File.Exists(Path.Combine(parentSidecar, "launcher.mjs")))
                {
                    return parentSidecar;
                }
            }
            return null;
        }

        private static string FindNodeExecutable()
        {
            List<string> candidates = new List<string>();
            string progFiles = Environment.GetEnvironmentVariable("ProgramFiles");
            string progFilesX86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)");
            string localApp = Environment.GetEnvironmentVariable("LOCALAPPDATA");
            string userProf = Environment.GetEnvironmentVariable("USERPROFILE");

            if (!string.IsNullOrEmpty(progFiles))
            {
                candidates.Add(Path.Combine(progFiles, "nodejs", "node.exe"));
            }
            if (!string.IsNullOrEmpty(progFilesX86))
            {
                candidates.Add(Path.Combine(progFilesX86, "nodejs", "node.exe"));
            }
            if (!string.IsNullOrEmpty(localApp))
            {
                candidates.Add(Path.Combine(localApp, "Programs", "nodejs", "node.exe"));
                candidates.Add(Path.Combine(localApp, "fnm_multishells", "node.exe"));
            }
            if (!string.IsNullOrEmpty(userProf))
            {
                candidates.Add(Path.Combine(userProf, "scoop", "shims", "node.exe"));
            }

            string pathEnv = Environment.GetEnvironmentVariable("PATH");
            if (!string.IsNullOrEmpty(pathEnv))
            {
                string[] parts = pathEnv.Split(';');
                for (int i = 0; i < parts.Length; i++)
                {
                    string dir = parts[i].Trim().Trim('"');
                    if (!string.IsNullOrEmpty(dir))
                    {
                        candidates.Add(Path.Combine(dir, "node.exe"));
                    }
                }
            }

            for (int i = 0; i < candidates.Count; i++)
            {
                try
                {
                    if (File.Exists(candidates[i]))
                    {
                        return candidates[i];
                    }
                }
                catch { }
            }

            return null;
        }

        private static void AppendBootLog(string line)
        {
            if (string.IsNullOrEmpty(line)) return;
            string stamped = string.Format("[{0}] {1}", DateTime.Now.ToString("HH:mm:ss"), line);
            lock (_logLock)
            {
                _recentLogs.Add(stamped);
                if (_recentLogs.Count > 120)
                {
                    _recentLogs.RemoveAt(0);
                }
                if (!string.IsNullOrEmpty(_logPath))
                {
                    try
                    {
                        File.AppendAllText(_logPath, stamped + Environment.NewLine, Encoding.UTF8);
                    }
                    catch { }
                }
            }
        }

        private static bool StartLauncherNodeProcess(string nodeExe, string workDir)
        {
            try
            {
                if (!string.IsNullOrEmpty(_logPath) && File.Exists(_logPath))
                {
                    try { File.WriteAllText(_logPath, "", Encoding.UTF8); } catch { }
                }
                AppendBootLog(string.Format("Node.js başlatılıyor: {0}", nodeExe));
                AppendBootLog(string.Format("Çalışma dizini: {0}", workDir));

                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = nodeExe;
                psi.Arguments = "\"launcher.mjs\"";
                psi.WorkingDirectory = workDir;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.StandardOutputEncoding = Encoding.UTF8;
                psi.StandardErrorEncoding = Encoding.UTF8;

                _nodeProc = new Process();
                _nodeProc.StartInfo = psi;
                _nodeProc.EnableRaisingEvents = true;
                _nodeProc.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e)
                {
                    if (!string.IsNullOrEmpty(e.Data)) AppendBootLog(e.Data);
                };
                _nodeProc.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e)
                {
                    if (!string.IsNullOrEmpty(e.Data)) AppendBootLog("[ERR] " + e.Data);
                };

                bool ok = _nodeProc.Start();
                if (!ok) return false;
                _startedNodeByUs = true;
                _nodeProc.BeginOutputReadLine();
                _nodeProc.BeginErrorReadLine();
                return true;
            }
            catch (Exception ex)
            {
                AppendBootLog("[EXCEPTION] " + ex.Message);
                return false;
            }
        }

        private static bool IsEndpointUp(string url, int timeoutMs)
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
                req.Method = "GET";
                req.Timeout = timeoutMs;
                req.ReadWriteTimeout = timeoutMs;
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    int code = (int)resp.StatusCode;
                    return code >= 200 && code < 500;
                }
            }
            catch
            {
                return false;
            }
        }

        private static bool WaitForHealth(int maxMs)
        {
            DateTime deadline = DateTime.UtcNow.AddMilliseconds(maxMs);
            while (DateTime.UtcNow < deadline)
            {
                if (IsEndpointUp(HealthUrl, 700))
                {
                    return true;
                }
                Thread.Sleep(250);
            }
            return false;
        }

        private static bool WaitForHealthWithProcessCheck(int maxMs)
        {
            DateTime deadline = DateTime.UtcNow.AddMilliseconds(maxMs);
            while (DateTime.UtcNow < deadline)
            {
                if (IsEndpointUp(HealthUrl, 700))
                {
                    return true;
                }
                if (_nodeProc != null && _nodeProc.HasExited)
                {
                    Thread.Sleep(200);
                    return false;
                }
                Thread.Sleep(250);
            }
            return false;
        }

        private static void PostJsonAsync(string url)
        {
            ThreadPool.QueueUserWorkItem(delegate(object state)
            {
                try
                {
                    HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
                    req.Method = "POST";
                    req.ContentType = "application/json";
                    req.Timeout = 10000;
                    byte[] payload = Encoding.UTF8.GetBytes("{}");
                    req.ContentLength = payload.Length;
                    using (Stream s = req.GetRequestStream())
                    {
                        s.Write(payload, 0, payload.Length);
                    }
                    using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                    {
                        resp.Close();
                    }
                }
                catch { }
            });
        }

        private static void PostJsonSync(string url, int timeoutMs)
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
                req.Method = "POST";
                req.ContentType = "application/json";
                req.Timeout = timeoutMs;
                byte[] payload = Encoding.UTF8.GetBytes("{}");
                req.ContentLength = payload.Length;
                using (Stream s = req.GetRequestStream())
                {
                    s.Write(payload, 0, payload.Length);
                }
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    resp.Close();
                }
            }
            catch { }
        }

        private static string FindAppBrowserExecutable()
        {
            string[] regPaths = new string[]
            {
                @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe",
                @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe",
                @"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe",
                @"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe"
            };

            RegistryKey[] hives = new RegistryKey[] { Registry.LocalMachine, Registry.CurrentUser };
            for (int h = 0; h < hives.Length; h++)
            {
                for (int r = 0; r < regPaths.Length; r++)
                {
                    try
                    {
                        using (RegistryKey key = hives[h].OpenSubKey(regPaths[r]))
                        {
                            if (key != null)
                            {
                                object val = key.GetValue("");
                                if (val != null)
                                {
                                    string p = val.ToString().Trim().Trim('"');
                                    if (!string.IsNullOrEmpty(p) && File.Exists(p))
                                    {
                                        return p;
                                    }
                                }
                            }
                        }
                    }
                    catch { }
                }
            }

            string pf = Environment.GetEnvironmentVariable("ProgramFiles");
            string pfx86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)");
            string localApp = Environment.GetEnvironmentVariable("LOCALAPPDATA");

            List<string> fallbacks = new List<string>();
            if (!string.IsNullOrEmpty(pfx86))
            {
                fallbacks.Add(Path.Combine(pfx86, "Microsoft", "Edge", "Application", "msedge.exe"));
                fallbacks.Add(Path.Combine(pfx86, "Google", "Chrome", "Application", "chrome.exe"));
            }
            if (!string.IsNullOrEmpty(pf))
            {
                fallbacks.Add(Path.Combine(pf, "Microsoft", "Edge", "Application", "msedge.exe"));
                fallbacks.Add(Path.Combine(pf, "Google", "Chrome", "Application", "chrome.exe"));
            }
            if (!string.IsNullOrEmpty(localApp))
            {
                fallbacks.Add(Path.Combine(localApp, "Microsoft", "Edge", "Application", "msedge.exe"));
                fallbacks.Add(Path.Combine(localApp, "Google", "Chrome", "Application", "chrome.exe"));
            }

            for (int i = 0; i < fallbacks.Count; i++)
            {
                try
                {
                    if (File.Exists(fallbacks[i])) return fallbacks[i];
                }
                catch { }
            }
            return null;
        }

        private static void OpenAppWindow(string url)
        {
            try
            {
                string browserExe = FindAppBrowserExecutable();
                if (!string.IsNullOrEmpty(browserExe))
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = browserExe;
                    psi.Arguments = string.Format("--app=\"{0}\" --window-size=1280,860", url);
                    psi.UseShellExecute = false;
                    Process.Start(psi);
                    return;
                }
            }
            catch { }

            try
            {
                ProcessStartInfo fallbackPsi = new ProcessStartInfo();
                fallbackPsi.FileName = url;
                fallbackPsi.UseShellExecute = true;
                Process.Start(fallbackPsi);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    string.Format("Tarayıcı açılamadı: {0}\nAdres: {1}", ex.Message, url),
                    "Webtoon RPG Studio",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning
                );
            }
        }

        private static Icon CreateStudioTrayIcon()
        {
            using (Bitmap bmp = new Bitmap(32, 32))
            using (Graphics g = Graphics.FromImage(bmp))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.Clear(Color.FromArgb(11, 14, 20));

                using (SolidBrush borderBrush = new SolidBrush(Color.FromArgb(56, 189, 248)))
                {
                    g.FillRectangle(borderBrush, 2, 2, 28, 28);
                }
                using (SolidBrush innerBrush = new SolidBrush(Color.FromArgb(17, 22, 32)))
                {
                    g.FillRectangle(innerBrush, 4, 4, 24, 24);
                }
                using (Font f = new Font("Segoe UI", 10f, FontStyle.Bold, GraphicsUnit.Point))
                using (SolidBrush txtBrush = new SolidBrush(Color.FromArgb(56, 189, 248)))
                {
                    StringFormat sf = new StringFormat();
                    sf.Alignment = StringAlignment.Center;
                    sf.LineAlignment = StringAlignment.Center;
                    g.DrawString("WR", f, txtBrush, new RectangleF(2, 3, 28, 26), sf);
                }

                IntPtr hIcon = bmp.GetHicon();
                return Icon.FromHandle(hIcon);
            }
        }

        private static void InitializeTrayIcon()
        {
            ContextMenuStrip menu = new ContextMenuStrip();

            ToolStripMenuItem openLauncherItem = new ToolStripMenuItem("Başlatıcı Konsolunu Aç (:3848)");
            openLauncherItem.Font = new Font(openLauncherItem.Font, FontStyle.Bold);
            openLauncherItem.Click += delegate(object s, EventArgs e) { OpenAppWindow(LauncherUrl); };
            menu.Items.Add(openLauncherItem);

            ToolStripMenuItem openVaultItem = new ToolStripMenuItem("Canlı Kasa & Gardırop (:3847)");
            openVaultItem.Click += delegate(object s, EventArgs e) { OpenAppWindow(SidecarUrl); };
            menu.Items.Add(openVaultItem);

            ToolStripMenuItem openStItem = new ToolStripMenuItem("SillyTavern Arayüzünü Aç (:8000)");
            openStItem.Click += delegate(object s, EventArgs e)
            {
                try
                {
                    Process.Start(new ProcessStartInfo(SillyTavernUrl) { UseShellExecute = true });
                }
                catch { }
            };
            menu.Items.Add(openStItem);

            menu.Items.Add(new ToolStripSeparator());

            ToolStripMenuItem startAllItem = new ToolStripMenuItem("Tüm Servisleri Başlat");
            startAllItem.Click += delegate(object s, EventArgs e) { PostJsonAsync(StartAllUrl); };
            menu.Items.Add(startAllItem);

            ToolStripMenuItem stopAllItem = new ToolStripMenuItem("Tüm Servisleri Durdur");
            stopAllItem.Click += delegate(object s, EventArgs e) { PostJsonAsync(StopAllUrl); };
            menu.Items.Add(stopAllItem);

            menu.Items.Add(new ToolStripSeparator());

            ToolStripMenuItem openFolderItem = new ToolStripMenuItem("Sidecar Klasörünü Aç");
            openFolderItem.Click += delegate(object s, EventArgs e)
            {
                if (!string.IsNullOrEmpty(_launcherDir) && Directory.Exists(_launcherDir))
                {
                    try
                    {
                        Process.Start(new ProcessStartInfo("explorer.exe", "\"" + _launcherDir + "\"") { UseShellExecute = true });
                    }
                    catch { }
                }
            };
            menu.Items.Add(openFolderItem);

            ToolStripMenuItem exitItem = new ToolStripMenuItem("Servisleri Kapat ve Çık");
            exitItem.Click += delegate(object s, EventArgs e) { ShutdownAndExit(); };
            menu.Items.Add(exitItem);

            _trayIcon = new NotifyIcon();
            _trayIcon.Icon = CreateStudioTrayIcon();
            _trayIcon.Text = "Webtoon RPG Studio (:3848)";
            _trayIcon.ContextMenuStrip = menu;
            _trayIcon.Visible = true;
            _trayIcon.DoubleClick += delegate(object s, EventArgs e) { OpenAppWindow(LauncherUrl); };
        }

        private static void StopNodeProcess()
        {
            if (_startedNodeByUs && _nodeProc != null)
            {
                try
                {
                    if (!_nodeProc.HasExited)
                    {
                        _nodeProc.Kill();
                    }
                }
                catch { }
            }
        }

        private static void ShutdownAndExit()
        {
            PostJsonSync(StopAllUrl, 5000);
            StopNodeProcess();
            if (_trayIcon != null)
            {
                _trayIcon.Visible = false;
            }
            Application.Exit();
        }

        private static void ShowBootErrorDialog(string headerText)
        {
            StringBuilder sb = new StringBuilder();
            lock (_logLock)
            {
                if (_recentLogs.Count == 0 && !string.IsNullOrEmpty(_logPath) && File.Exists(_logPath))
                {
                    try { sb.Append(File.ReadAllText(_logPath, Encoding.UTF8)); } catch { }
                }
                else
                {
                    for (int i = 0; i < _recentLogs.Count; i++)
                    {
                        sb.AppendLine(_recentLogs[i]);
                    }
                }
            }

            if (sb.Length == 0)
            {
                sb.AppendLine("Çıktı yakalanamadı. Node.js 22+ kurulu olduğundan ve 3848 portunun boş olduğundan emin olun.");
            }

            Form dlg = new Form();
            dlg.Text = "Webtoon RPG Studio — Başlatma Hatası";
            dlg.Width = 720;
            dlg.Height = 460;
            dlg.StartPosition = FormStartPosition.CenterScreen;
            dlg.BackColor = Color.FromArgb(11, 14, 20);
            dlg.ForeColor = Color.FromArgb(241, 245, 249);
            dlg.MinimizeBox = false;

            Label lbl = new Label();
            lbl.Text = headerText;
            lbl.Dock = DockStyle.Top;
            lbl.Height = 42;
            lbl.Padding = new Padding(14, 12, 14, 6);
            lbl.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);

            TextBox logBox = new TextBox();
            logBox.Multiline = true;
            logBox.ReadOnly = true;
            logBox.ScrollBars = ScrollBars.Both;
            logBox.WordWrap = false;
            logBox.Dock = DockStyle.Fill;
            logBox.BackColor = Color.FromArgb(17, 22, 32);
            logBox.ForeColor = Color.FromArgb(203, 213, 225);
            logBox.Font = new Font("Consolas", 9f);
            logBox.Text = sb.ToString();

            Panel footer = new Panel();
            footer.Dock = DockStyle.Bottom;
            footer.Height = 48;
            footer.Padding = new Padding(12, 8, 12, 8);

            Button closeBtn = new Button();
            closeBtn.Text = "Kapat";
            closeBtn.Width = 100;
            closeBtn.Height = 30;
            closeBtn.Dock = DockStyle.Right;
            closeBtn.BackColor = Color.FromArgb(30, 41, 59);
            closeBtn.ForeColor = Color.White;
            closeBtn.FlatStyle = FlatStyle.Flat;
            closeBtn.Click += delegate(object s, EventArgs e) { dlg.Close(); };

            footer.Controls.Add(closeBtn);
            dlg.Controls.Add(logBox);
            dlg.Controls.Add(footer);
            dlg.Controls.Add(lbl);
            dlg.ShowDialog();
        }
    }
}
