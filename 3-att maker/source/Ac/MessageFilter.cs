using System;
using System.Runtime.InteropServices;
using AttributeMakerApp;

namespace AttributeMakerApp.Ac
{
    /// <summary>
    /// وقتی اتوکد مشغول است، COM درخواست را با RPC_E_CALL_REJECTED رد می‌کند.
    /// این فیلتر به‌جای خطا، چند صد میلی‌ثانیه صبر می‌کند و دوباره تلاش می‌کند.
    /// </summary>
    [ComImport, Guid("00000016-0000-0000-C000-000000000046"),
     InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IOleMessageFilter
    {
        [PreserveSig]
        int HandleInComingCall(int dwCallType, IntPtr hTaskCaller, int dwTickCount, IntPtr lpInterfaceInfo);

        [PreserveSig]
        int RetryRejectedCall(IntPtr hTaskCallee, int dwTickCount, int dwRejectType);

        [PreserveSig]
        int MessagePending(IntPtr hTaskCallee, int dwTickCount, int dwPendingType);
    }

    public class ComRetryFilter : IOleMessageFilter
    {
        [DllImport("ole32.dll")]
        private static extern int CoRegisterMessageFilter(IOleMessageFilter newFilter, out IOleMessageFilter oldFilter);

        public static void Register()
        {
            try
            {
                IOleMessageFilter old;
                CoRegisterMessageFilter(new ComRetryFilter(), out old);
            }
            catch { }
        }

        public int HandleInComingCall(int dwCallType, IntPtr hTaskCaller, int dwTickCount, IntPtr lpInterfaceInfo)
        {
            return 0; // SERVERCALL_ISHANDLED
        }

        static DateTime _firstReject = DateTime.MinValue;

        public int RetryRejectedCall(IntPtr hTaskCallee, int dwTickCount, int dwRejectType)
        {
            if (_firstReject == DateTime.MinValue) _firstReject = DateTime.Now;
            if ((DateTime.Now - _firstReject).TotalSeconds > 25)
            {
                _firstReject = DateTime.MinValue;
                Log.Write("com: server stayed busy for 25s, giving up");
                return -1;                      // تسلیم شو تا خطا به کد برگردد
            }
            return 400;                          // 400ms بعد دوباره تلاش کن
        }

        public int MessagePending(IntPtr hTaskCallee, int dwTickCount, int dwPendingType)
        {
            return 2; // PENDINGMSG_WAITDEFPROCESS
        }
    }
}
