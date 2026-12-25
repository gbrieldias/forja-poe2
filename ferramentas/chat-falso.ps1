# Compila uma janela que finge ser o jogo com um bate-papo: Enter abre, Enter envia. O que foi enviado vai para o arquivo. Uso: chat-falso.ps1 <pasta\PathOfExileTeste.exe>
param([string]$Saida)
Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing -OutputAssembly $Saida -OutputType WindowsApplication -TypeDefinition @'
using System; using System.IO; using System.Drawing; using System.Windows.Forms;
class F : Form {
  string arq; TextBox c = new TextBox();
  F(string a){ arq=a; Text="Tela falsa"; FormBorderStyle=FormBorderStyle.None; WindowState=FormWindowState.Maximized; BackColor=Color.Black; KeyPreview=true;
    c.Visible=false; c.Width=600; c.Top=300; c.Left=60; Controls.Add(c);
    var t=new Timer(); t.Interval=30000; t.Tick+=(s,e)=>Close(); t.Start(); }
  void Diz(string x){ File.AppendAllText(arq, x+"\n"); }
  protected override bool ProcessCmdKey(ref Message m, Keys k){
    if(k==Keys.Enter){ if(!c.Visible){ c.Text=""; c.Visible=true; c.Focus(); Diz("abriu"); } else { Diz("enviou "+c.Text); c.Visible=false; Focus(); } return true; }
    if(k==Keys.F5){ Diz("F5 chegou ao jogo"); return true; }
    return base.ProcessCmdKey(ref m, k); }
  [STAThread] static void Main(string[] a){ Application.Run(new F(a[0])); }
}
'@
