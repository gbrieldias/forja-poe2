# Compila a janela que finge ser o jogo nos testes. Uso: jogo-falso.ps1 <pasta\PathOfExileTeste.exe>
param([string]$Saida)
Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -OutputAssembly $Saida -OutputType WindowsApplication -TypeDefinition @'
using System; using System.IO; using System.Drawing; using System.Windows.Forms; using System.Runtime.InteropServices;
class F : Form {
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  string arq, atual="";
  F(string a){ arq=a; Text="Tela falsa"; FormBorderStyle=FormBorderStyle.None; WindowState=FormWindowState.Maximized; DoubleBuffered=true; BackColor=Color.Black;
    var t=new Timer(); t.Interval=100; t.Tick+=(s,e)=>{ try { var n=File.ReadAllText(arq).Trim(); if(n=="fim"){Close();return;} if(n!=atual){ atual=n; BackgroundImage=Image.FromFile(n); BackgroundImageLayout=ImageLayout.None; Invalidate(); } } catch {} }; t.Start(); }
  [STAThread] static void Main(string[] a){ SetProcessDPIAware(); Application.Run(new F(a[0])); }
}
'@
