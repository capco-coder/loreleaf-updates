// Original WASAPI shared-mode loopback bridge. No mic, file writes or network.
using System;
using System.Runtime.InteropServices;
using System.Threading;
using System.Globalization;
using System.IO;
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class DeviceEnumerator {}
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDeviceEnumerator {
 [PreserveSig] int EnumAudioEndpoints(int flow,uint mask,out IntPtr devices);
 [PreserveSig] int GetDefaultAudioEndpoint(int flow,int role,out IDevice device);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDevice {
 [PreserveSig] int Activate(ref Guid iid,uint clsctx,IntPtr parameters,[MarshalAs(UnmanagedType.IUnknown)]out object client);
 [PreserveSig] int OpenPropertyStore(uint access,out IntPtr properties);
 [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)]out string id);
}
[ComImport, Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioClient {
 [PreserveSig] int Initialize(int share,uint flags,long duration,long period,IntPtr format,IntPtr session);
 [PreserveSig] int GetBufferSize(out uint frames);
 [PreserveSig] int GetStreamLatency(out long value);
 [PreserveSig] int GetCurrentPadding(out uint frames);
 [PreserveSig] int IsFormatSupported(int mode,IntPtr format,out IntPtr close);
 [PreserveSig] int GetMixFormat(out IntPtr format);
 [PreserveSig] int GetDevicePeriod(out long a,out long b);
 [PreserveSig] int Start();
 [PreserveSig] int Stop();
 [PreserveSig] int Reset();
 [PreserveSig] int SetEventHandle(IntPtr handle);
 [PreserveSig] int GetService(ref Guid iid,[MarshalAs(UnmanagedType.IUnknown)]out object capture);
}
[ComImport, Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ICapture {
 [PreserveSig] int GetBuffer(out IntPtr data,out uint frames,out uint flags,out ulong pos,out ulong time);
 [PreserveSig] int ReleaseBuffer(uint frames);
 [PreserveSig] int GetNextPacketSize(out uint frames);
}
class Capture {
 static volatile bool quit;
 static void Check(int hr){if(hr<0)Marshal.ThrowExceptionForHR(hr);}
 static void Free(object o){if(o!=null&&Marshal.IsComObject(o))Marshal.ReleaseComObject(o);}
 static float Sample(byte[] b,int i,int bits,bool fp){
  float v;
  if(fp&&bits==32)v=BitConverter.ToSingle(b,i);
  else if(!fp&&bits==16)v=BitConverter.ToInt16(b,i)/32768f;
  else if(!fp&&bits==24){int n=b[i]|b[i+1]<<8|b[i+2]<<16;if((n&0x800000)!=0)n|=unchecked((int)0xff000000);v=n/8388608f;}
  else if(!fp&&bits==32)v=BitConverter.ToInt32(b,i)/2147483648f;
  else throw new NotSupportedException("Unsupported loopback sample format");
  return float.IsNaN(v)||float.IsInfinity(v)?0:Math.Max(-1,Math.Min(1,v));
 }
 static void Output(byte[] b,int frames,int channels,int bits,int align,bool fp,int rate,bool silent){
  // Bounded chunks over a private child pipe; no material is retained.
  for(int offset=0;offset<frames;offset+=1024){
   int len=Math.Min(1024,frames-offset);float[] stereo=new float[len*2];
   if(!silent)for(int i=0;i<len;i++){
    int start=(offset+i)*align;stereo[i*2]=Sample(b,start,bits,fp);stereo[i*2+1]=channels==1?stereo[i*2]:Sample(b,start+bits/8,bits,fp);
   }
   byte[] data=new byte[stereo.Length*4];Buffer.BlockCopy(stereo,0,data,0,data.Length);
   Console.WriteLine("{\"rate\":"+rate+",\"pcm\":\""+Convert.ToBase64String(data)+"\"}");
  }
 }
 [MTAThread] static int Main(string[] args){
  if(args.Length==1&&args[0]=="--self-test"){
   if(Math.Abs(Sample(new byte[]{0,64},0,16,false)-.5f)>0.0001f||Sample(new byte[]{0,0,128},0,24,false)!=-1f)return 2;
   Output(new byte[]{0,64,0,192},1,2,16,4,false,48000,false);return 0;
  }
  IDeviceEnumerator en=null;IDevice dev=null;IAudioClient client=null;ICapture cap=null;IntPtr fmt=IntPtr.Zero;bool started=false;
  new Thread(delegate(){try{while(Console.ReadLine()!=null){} }catch{}quit=true;}){IsBackground=true}.Start();
  try{
   en=(IDeviceEnumerator)new DeviceEnumerator();Check(en.GetDefaultAudioEndpoint(0,1,out dev));string initial;Check(dev.GetId(out initial));
   Guid iid=typeof(IAudioClient).GUID;object o;Check(dev.Activate(ref iid,23,IntPtr.Zero,out o));client=(IAudioClient)o;
   Check(client.GetMixFormat(out fmt));int tag=(ushort)Marshal.ReadInt16(fmt,0),channels=(ushort)Marshal.ReadInt16(fmt,2),rate=Marshal.ReadInt32(fmt,4),align=(ushort)Marshal.ReadInt16(fmt,12),bits=(ushort)Marshal.ReadInt16(fmt,14);
   bool fp=tag==3;if(tag==65534){if(Marshal.ReadInt16(fmt,16)<22)throw new NotSupportedException("Invalid WAVEFORMATEXTENSIBLE");int sub=Marshal.ReadInt32(fmt,24);if(sub!=1&&sub!=3)throw new NotSupportedException("Unknown sample encoding");fp=sub==3;}else if(tag!=1&&tag!=3)throw new NotSupportedException("Unknown wave format");
   if(channels<1||channels>32||rate<8000||rate>192000||align<channels*bits/8||(fp?bits!=32:bits!=16&&bits!=24&&bits!=32))throw new NotSupportedException("Unsupported mix format");
   Check(client.Initialize(0,0x00020000,1000000,0,fmt,IntPtr.Zero));iid=typeof(ICapture).GUID;Check(client.GetService(ref iid,out o));cap=(ICapture)o;Check(client.Start());started=true;
   Console.WriteLine("{\"type\":\"ready\"}");var watch=System.Diagnostics.Stopwatch.StartNew();long next=1500;
   while(!quit){
    uint frames;Check(cap.GetNextPacketSize(out frames));
    while(frames>0&&!quit){IntPtr ptr;uint flags;ulong p,t;Check(cap.GetBuffer(out ptr,out frames,out flags,out p,out t));
     try{if(frames>rate*2)throw new IOException("Invalid audio packet length");bool silent=(flags&2)!=0;byte[] data=new byte[silent?0:checked((int)frames*align)];if(!silent)Marshal.Copy(ptr,data,0,data.Length);Output(data,(int)frames,channels,bits,align,fp,rate,silent);}
     finally{Check(cap.ReleaseBuffer(frames));}Check(cap.GetNextPacketSize(out frames));
    }
    if(watch.ElapsedMilliseconds>=next){next=watch.ElapsedMilliseconds+1500;IDevice current=null;try{Check(en.GetDefaultAudioEndpoint(0,1,out current));string id;Check(current.GetId(out id));if(id!=initial)break;}finally{Free(current);}}
    Thread.Sleep(10);
   }
   return 0;
  }catch(Exception e){Console.Error.WriteLine(e.GetType().Name+": "+e.Message);return 1;}
  finally{if(started)client.Stop();if(fmt!=IntPtr.Zero)Marshal.FreeCoTaskMem(fmt);Free(cap);Free(client);Free(dev);Free(en);}
 }
}
