// MIT. Windows x64 / .NET Framework 4.8. No service, socket or browser profile access.
using System;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Automation;
using System.Windows.Forms;
using UI = System.Windows.Automation.AutomationElement;

sealed class Frame {
    public IntPtr Window;
    public string Lesson, Clock, Toggle;
    public bool Enabled, AtEnd;
    public Point Center;
    public UI Button;
    public string Id { get { return Window + "|" + Lesson; } }
    public bool Ready { get { return Enabled && Toggle == "重播" && AtEnd; } }
}

static class MonitorPip {
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
    delegate bool Visitor(IntPtr window, IntPtr param);
    [DllImport("user32.dll")] static extern bool EnumWindows(Visitor visitor, IntPtr param);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int size);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out int pid);

    static UI Find(UI root, AutomationProperty key, string value) {
        return root == null ? null : root.FindFirst(TreeScope.Descendants, new PropertyCondition(key, value));
    }
    static UI Child(UI root, string id) {
        return root == null ? null : root.FindFirst(TreeScope.Children, new PropertyCondition(UI.AutomationIdProperty,id));
    }
    static readonly Regex Clock = new Regex(@"^(\d{1,5}):([0-5]\d) / (\d{1,5}):([0-5]\d)$");
    public static bool Finished(string clock) {
        var m = Clock.Match(clock ?? "");
        if (!m.Success) return false;
        int elapsed = int.Parse(m.Groups[1].Value)*60 + int.Parse(m.Groups[2].Value);
        int duration = int.Parse(m.Groups[3].Value)*60 + int.Parse(m.Groups[4].Value);
        return duration > 0 && elapsed == duration;
    }

    public static Frame Read(IntPtr hwnd) {
        if (!IsWindowVisible(hwnd) || IsIconic(hwnd)) return null;
        int pid;
        GetWindowThreadProcessId(hwnd, out pid);
        using (var p = Process.GetProcessById(pid)) if (p.ProcessName != "chrome") return null;
        var window = UI.FromHandle(hwnd);
        var frame = Find(window, UI.ClassNameProperty, "PictureInPictureBrowserFrameView");
        if (Find(frame, UI.NameProperty, "studyvideoh5.zhihuishu.com") == null) return null;
        var doc = Find(window, UI.NameProperty, "互动小窗 · 智慧树");
        if (doc == null || doc.Current.ControlType != ControlType.Document) return null;
        var tools = Child(doc,"tools");
        var stage = Child(doc,"stage");
        var next = Child(tools,"next");
        var toggle = Child(tools,"toggle");
        var back = Child(tools,"back");
        if (next == null || toggle == null || stage == null || back == null ||
            next.Current.ControlType != ControlType.Button || next.Current.Name != "下一个视频" ||
            back.Current.Name != "回课程") return null;
        var texts = tools.FindAll(TreeScope.Children, new PropertyCondition(UI.ControlTypeProperty, ControlType.Text));
        string lesson = "", clock = "";
        foreach (UI text in texts) {
            string value = text.Current.Name.Trim();
            if (Clock.IsMatch(value)) clock = value;
            else if (lesson == "") lesson = value;
        }
        var box = next.Current.BoundingRectangle;
        bool available = !box.IsEmpty && box.Width > 10 && box.Height > 10 &&
            next.Current.IsEnabled && !next.Current.IsOffscreen && toggle.Current.IsEnabled &&
            Child(stage,"sheet") == null && Child(stage,"notice") == null &&
            next.FindFirst(TreeScope.Children,new PropertyCondition(UI.ControlTypeProperty,ControlType.ListItem)) != null;
        return new Frame { Window=hwnd, Button=next, Lesson=lesson, Clock=clock, Toggle=toggle.Current.Name,
            Enabled=available && lesson.Length>0, AtEnd=Finished(clock),
            Center=available ? new Point((int)(box.X+box.Width/2),(int)(box.Y+box.Height/2)) : Point.Empty };
    }

    public static Frame Locate() {
        var candidates = new System.Collections.Generic.List<IntPtr>();
        EnumWindows(delegate(IntPtr h, IntPtr unused) {
            if (!IsWindowVisible(h) || IsIconic(h)) return true;
            var text = new StringBuilder(512);
            GetWindowText(h,text,text.Capacity);
            if (text.ToString().Contains("智慧树") && !text.ToString().EndsWith(" - Google Chrome")) {
                GetClassName(h,text,text.Capacity);
                if (text.ToString()=="Chrome_WidgetWin_1") candidates.Add(h);
            }
            return true;
        },IntPtr.Zero);
        Frame result = null;
        foreach (var h in candidates) {
            var f = Read(h);
            if (f == null) continue;
            if (result != null) return null;
            result = f;
        }
        return result;
    }
}

sealed class Gate {
    string pending="", clicked="";
    long since;
    Point center;
    public void Reset() { pending=""; }
    public void Mark(Frame f) { clicked=f.Id; Reset(); }
    public bool Due(Frame f,long now,out string message) {
        message="等待一个智慧树互动小窗";
        if (f == null) { Reset(); return false; }
        if (f.Id==clicked) { Reset(); message="本节已尝试过，等待切换"; return false; }
        if (!f.Ready) {
            Reset();
            message=!f.Enabled ? "有弹窗、正在切换或已到末节" :
                f.Toggle=="暂停" ? "播放中，播完后自动点下一节" :
                f.Toggle=="播放" ? "视频已暂停，不会切换" : "等待确认播放结束";
            return false;
        }
        if (pending!=f.Id || f.Center!=center) {
            pending=f.Id; center=f.Center; since=now;
        }
        message="本节已播完，正在确认下一节";
        return now-since >= 2000;
    }
}

static class Mouse {
    [StructLayout(LayoutKind.Sequential)]
    struct LastInput { public uint Size, Time; }
    [StructLayout(LayoutKind.Sequential)]
    struct MouseInput {
        public int X,Y;
        public uint Data, Flags, Time;
        public UIntPtr Extra;
    }
    // Keep MOUSEINPUT nested so its native pointer alignment is respected on x64.
    [StructLayout(LayoutKind.Sequential)]
    struct Input {
        public uint Type;
        public MouseInput MouseData;
    }
    public static bool ValidLayout() {
        return Marshal.SizeOf(typeof(Input)) == 40 && Marshal.OffsetOf(typeof(Input),"MouseData").ToInt32() == 8;
    }
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point pt);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LastInput state);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out Point pt);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x,int y);
    [DllImport("user32.dll")] static extern uint SendInput(uint count, Input[] inputs, int size);
    static bool ClearKeys() {
        foreach(int vk in new[]{1,2,4,5,6,16,17,18,91,92})
            if (GetAsyncKeyState(vk)<0) return false;
        return true;
    }
    public static bool Idle() {
        var state = new LastInput {Size=(uint)Marshal.SizeOf(typeof(LastInput))};
        return GetLastInputInfo(ref state) && unchecked((uint)Environment.TickCount-state.Time)>=1200 && ClearKeys();
    }
    static bool Owns(Frame f) {
        return GetAncestor(WindowFromPoint(f.Center),2)==f.Window;
    }
    public static bool Hit(Frame f) {
        if (!f.Enabled || !Owns(f)) return false;
        var el=UI.FromPoint(new System.Windows.Point(f.Center.X,f.Center.Y));
        for(int i=0; el!=null && i<8; i++) {
            if (Automation.Compare(el,f.Button)) return true;
            el=TreeWalker.ControlViewWalker.GetParent(el);
        }
        return false;
    }
    // Result: null if no input was sent. Never retry a partially delivered click.
    public static bool? Click(Frame f, Func<bool> cancelled) {
        Point original, current;
        if (!Hit(f) || !GetCursorPos(out original) || !Idle() || cancelled()) return null;
        if (!SetCursorPos(f.Center.X,f.Center.Y)) return null;
        try {
            if (!f.Button.Current.IsEnabled || !GetCursorPos(out current) || current!=f.Center ||
                !Owns(f) || !ClearKeys() || cancelled()) return null;
            var events = new[]{new Input{MouseData=new MouseInput{Flags=2}}, new Input{MouseData=new MouseInput{Flags=4}}};
            uint sent=SendInput(2,events,Marshal.SizeOf(typeof(Input)));
            if (sent==1) SendInput(1,new[]{events[1]},Marshal.SizeOf(typeof(Input)));
            return sent==2;
        } finally {
            if(GetCursorPos(out current) && current==f.Center) SetCursorPos(original.X,original.Y);
        }
    }
}

sealed class Panel : Form {
    readonly Label status=new Label(), lesson=new Label();
    readonly Button pause=new Button();
    readonly Gate gate=new Gate();
    readonly Stopwatch timer=Stopwatch.StartNew();
    volatile bool paused, closed;
    int revision;
    readonly bool once;
    public Panel(bool oneTime) {
        once=oneTime;
        Text="Course PiP  ·  自动下一节" + (once ? "  ·  单次测试" : "");
        Font=new Font("Microsoft YaHei UI",10);
        AutoScaleMode=AutoScaleMode.Dpi;
        AutoScaleDimensions=new SizeF(96,96);
        ClientSize=new Size(414,192);
        BackColor=Color.FromArgb(16,44,64);
        ForeColor=Color.White;
        FormBorderStyle=FormBorderStyle.FixedSingle;
        MaximizeBox=false;
        StartPosition=FormStartPosition.CenterScreen;
        status.SetBounds(18,17,382,32);
        status.Font=new Font(Font.FontFamily,12,FontStyle.Bold);
        status.Text="正在寻找互动小窗…";
        lesson.SetBounds(18,58,380,30);
        lesson.AutoEllipsis=true;
        lesson.ForeColor=Color.FromArgb(193,221,237);
        var hint=new Label{Text="仅在播完后移动鼠标单击一次，关闭本程序即可退出。",Font=new Font(Font.FontFamily,9)};
        hint.SetBounds(18,90,392,32);
        pause.SetBounds(19,132,135,39);
        pause.Text="暂停自动切换";
        pause.FlatStyle=FlatStyle.Flat;
        pause.FlatAppearance.BorderSize=0;
        pause.BackColor=Color.FromArgb(131,231,203);
        pause.ForeColor=BackColor;
        pause.Click+=delegate {
            paused=!paused;
            Interlocked.Increment(ref revision);
            pause.Text=paused ? "继续自动切换" : "暂停自动切换";
            status.Text=paused ? "已暂停自动切换" : "正在寻找互动小窗…";
        };
        Controls.AddRange(new Control[]{status,lesson,hint,pause});
        FormClosing+=delegate {closed=true;};
        Shown+=delegate {new Thread(Loop){IsBackground=true}.Start();};
    }
    void Loop() {
        int last=-1;
        string previous="";
        while (!closed) {
            if (once && timer.ElapsedMilliseconds>480000) {BeginInvoke((Action)Close); return;}
            int version=Volatile.Read(ref revision);
            if (last!=version) {gate.Reset(); last=version;}
            if (!paused) {
                string msg, detail="";
                try {
                    var f=MonitorPip.Locate();
                    if (f!=null) detail=f.Lesson+"   "+f.Clock;
                    if (once && f!=null) {
                        string state=f.Toggle+" enabled="+f.Enabled+" end="+f.Ready+" center="+f.Center;
                        if (state!=previous) {Console.WriteLine(DateTime.Now.ToString("HH:mm:ss")+" "+f.Clock+" "+state); previous=state;}
                    }
                    if (gate.Due(f,timer.ElapsedMilliseconds,out msg)) {
                        if (!Mouse.Idle()) msg="等待鼠标和键盘空闲";
                        else {
                            var latest=MonitorPip.Read(f.Window);
                            if (latest==null || latest.Id!=f.Id || !latest.Ready || latest.Center!=f.Center) gate.Reset();
                            else {
                                var sent=Mouse.Click(latest,()=>paused || closed || version!=Volatile.Read(ref revision));
                                if (sent.HasValue) {
                                    gate.Mark(latest);
                                    msg=sent.Value ? "已点击下一节" : "鼠标未能完成点击，请手动切换";
                                    if (once) {
                                        Console.WriteLine(DateTime.Now.ToString("HH:mm:ss")+" click="+sent.Value+" "+latest.Clock+" "+latest.Center);
                                        BeginInvoke((Action)Close);
                                        return;
                                    }
                                } else msg="等待按钮可见、鼠标空闲";
                            }
                        }
                    }
                } catch (Exception) {gate.Reset(); msg="等待小窗控件就绪";}
                if (!closed) try {
                    BeginInvoke((Action)delegate {
                        if (!paused && version==revision) {status.Text=msg; lesson.Text=detail;}
                    });
                } catch (InvalidOperationException) {return;}
            }
            Thread.Sleep(700);
        }
    }
}

static class Program {
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
    static void Check(bool ok,string label) {if(!ok) throw new Exception(label);}
    static void Test() {
        Check(Mouse.ValidLayout(),"native INPUT layout");
        string s;
        var g=new Gate();
        var a=new Frame {Window=(IntPtr)7, Lesson="A", AtEnd=true, Enabled=true, Toggle="播放"};
        Check(!g.Due(a,0,out s),"pause");
        a.Toggle="暂停";
        Check(!g.Due(a,3000,out s),"playing");
        a.Toggle="重播";
        Check(!g.Due(a,3100,out s),"start");
        a.Enabled=false;
        Check(!g.Due(a,5600,out s),"blocked");
        a.Enabled=true;
        Check(!g.Due(a,6100,out s),"unblocked");
        a.Lesson="B";
        Check(!g.Due(a,8200,out s),"manual change");
        a.Center=new Point(20,20);
        Check(!g.Due(a,10300,out s),"moved");
        Check(!g.Due(a,12299,out s),"early");
        Check(g.Due(a,12300,out s),"end");
        g.Mark(a);
        Check(!g.Due(null,14000,out s) && !g.Due(a,18000,out s) && !g.Due(a,24000,out s),"repeat");
        a.Lesson="C";
        Check(!g.Due(a,25000,out s) && g.Due(a,27000,out s),"next");
        Check(MonitorPip.Finished("5:55 / 5:55") && !MonitorPip.Finished("5:54 / 5:55") &&
            !MonitorPip.Finished("0:00 / 0:00") && !MonitorPip.Finished("--:-- / --:--"),"clock");
        Console.WriteLine("PASS: x64 INPUT, playback, pause, blocked, manual switch, moved button, delay, once, next, clock");
    }
    [STAThread]
    static int Main(string[] args) {
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        if(args.Length>0) Console.SetOut(new System.IO.StreamWriter(Console.OpenStandardOutput(),new UTF8Encoding(false)){AutoFlush=true});
        bool once=args.Length==1 && args[0]=="--once";
        if(args.Length!=0 && !once) {
            try {
                if(args[0]=="--self-test") {Test(); return 0;}
                if(args[0]!="--probe") return 2;
                for (int i=0;i<5;i++) {
                    var f=MonitorPip.Locate();
                    if(f!=null) {
                        Console.WriteLine("clock={0} toggle={1} enabled={2} end={3} center={4} hit={5}",f.Clock,f.Toggle,f.Enabled,f.Ready,f.Center,Mouse.Hit(f));
                        return 0;
                    }
                    Thread.Sleep(450);
                }
                Console.WriteLine("No matching PiP");
                return 1;
            } catch(Exception ex) {Console.WriteLine(ex.GetType().Name); return 1;}
        }
        bool first;
        using(var mutex=new Mutex(true,@"Local\CoursePipNext_51d212",out first)) {
            if(first) Application.Run(new Panel(once));
            else MessageBox.Show("自动下一节已在运行，请从任务栏打开。","Course PiP");
        }
        return 0;
    }
}
