"""Plankeo Catalog Admin Studio — desktop, no web service."""
import datetime as dt
import json
import os
import queue
import shutil
import threading
from pathlib import Path
import tkinter as tk
from tkinter import ttk, filedialog, messagebox
from catalog_collect import HOSTS, collect_live, extract, LIMIT
from catalog_admin_core import load_sources, save_sources, validate_sources, manifest, store_session, sessions, write_json

ROOT=Path(os.environ.get("LOCALAPPDATA",str(Path.home()/".local/share")))/"Plankeo"/"CatalogAdmin"

class App:
    def __init__(self,root):
        self.root=root
        root.title("Plankeo — Catalog Admin Studio 0.8.2")
        root.geometry("1050x720")
        root.minsize(720,520)
        self.rows=load_sources(ROOT)
        self.results=queue.Queue()
        self.busy=False
        self.editing=None
        self.history=[]
        style=ttk.Style(root)
        style.configure("Title.TLabel",font=("Segoe UI",18,"bold"))
        style.configure("TButton",padding=7)
        frame=ttk.Frame(root,padding=16)
        frame.pack(fill="both",expand=True)
        ttk.Label(frame,text="PLANKEO / Catalog Admin Studio",style="Title.TLabel").pack(anchor="w")
        ttk.Label(frame,text="Administration locale · aucune donnée publiée automatiquement").pack(anchor="w",pady=(0,12))
        self.stats=tk.StringVar()
        ttk.Label(frame,textvariable=self.stats).pack(anchor="w",pady=(0,8))
        tabs=ttk.Notebook(frame)
        tabs.pack(fill="both",expand=True)
        sources=ttk.Frame(tabs,padding=10)
        history=ttk.Frame(tabs,padding=10)
        tabs.add(sources,text="Sources et collecte")
        tabs.add(history,text="Sessions et erreurs")
        self.sources=ttk.Treeview(sources,columns=("merchant","url","active"),show="headings",height=9,selectmode="browse")
        for key,label,width in [("merchant","Enseigne",110),("url","Fiche produit",520),("active","Active",70)]:
            self.sources.heading(key,text=label)
            self.sources.column(key,width=width,stretch=key=="url")
        self.sources.pack(fill="both",expand=True)
        self.sources.bind("<<TreeviewSelect>>",self.select_source)
        editor=ttk.Frame(sources,padding=(0,10))
        editor.pack(fill="x")
        editor.columnconfigure(1,weight=1)
        self.merchant=tk.StringVar(value="castorama")
        self.url=tk.StringVar()
        self.permission=tk.StringVar()
        self.enabled=tk.BooleanVar(value=False)
        ttk.Label(editor,text="Enseigne").grid(row=0,column=0,sticky="w")
        ttk.Combobox(editor,textvariable=self.merchant,values=list(HOSTS),state="readonly").grid(row=0,column=1,sticky="ew",pady=3)
        ttk.Label(editor,text="URL exacte").grid(row=1,column=0,sticky="w")
        ttk.Entry(editor,textvariable=self.url).grid(row=1,column=1,sticky="ew",pady=3)
        ttk.Label(editor,text="Référence d'autorisation").grid(row=2,column=0,sticky="w")
        ttk.Entry(editor,textvariable=self.permission).grid(row=2,column=1,sticky="ew",pady=3)
        ttk.Checkbutton(editor,text="Activer (uniquement si collecte autorisée)",variable=self.enabled).grid(row=3,column=1,sticky="w")
        buttons=ttk.Frame(sources)
        buttons.pack(fill="x")
        self.actions=[]
        for label,fn in [("Nouveau",self.clear),("Enregistrer",self.save),("Supprimer",self.delete),("Importer sources",self.import_sources),("Exporter manifeste",self.export_manifest)]:
            self.add_button(buttons,label,fn)
        row=ttk.Frame(sources)
        row.pack(fill="x",pady=8)
        self.add_button(row,"Analyser un HTML local",self.offline)
        self.add_button(row,"Lancer la collecte autorisée",self.live)
        ttk.Label(sources,text="20 fiches actives maximum par session. Les refus et erreurs arrêtent la source. Aucun contournement.",wraplength=700).pack(anchor="w")
        self.runs=ttk.Treeview(history,columns=("date","mode","ok","errors"),show="headings",height=10,selectmode="browse")
        for key,label,width in [("date","Date UTC",240),("mode","Mode",100),("ok","Candidats",90),("errors","Erreurs",90)]:
            self.runs.heading(key,text=label)
            self.runs.column(key,width=width)
        self.runs.pack(fill="both",expand=True)
        self.runs.bind("<<TreeviewSelect>>",self.show_run)
        self.details=tk.Text(history,height=9,wrap="word",state="disabled")
        self.details.pack(fill="both",expand=True,pady=8)
        row=ttk.Frame(history)
        row.pack(fill="x")
        self.add_button(row,"Exporter le relevé pour Plankeo",self.export_run)
        self.add_button(row,"Ouvrir le dossier des sessions",self.open_folder)
        self.status=tk.StringVar(value="Prêt. Sources désactivées par défaut.")
        ttk.Label(frame,textvariable=self.status,wraplength=850).pack(anchor="w",pady=(8,0))
        root.protocol("WM_DELETE_WINDOW",self.close)
        self.refresh()
        self.poll()
    def add_button(self,parent,label,fn):
        b=ttk.Button(parent,text=label,command=lambda:self.guard(fn))
        b.pack(side="left",padx=(0,5))
        self.actions.append(b)
    def guard(self,fn):
        if self.busy:
            return
        try:
            fn()
        except (ValueError,OSError,KeyError,TypeError) as e:
            messagebox.showerror("Plankeo",str(e))
    def refresh(self):
        self.sources.delete(*self.sources.get_children())
        for i,r in enumerate(self.rows):
            self.sources.insert("","end",iid=str(i),values=(r["supplierId"],r["url"],"Oui" if r["enabled"] else "Non"))
        self.history=sessions(ROOT)
        self.runs.delete(*self.runs.get_children())
        for i,m in enumerate(self.history):
            self.runs.insert("","end",iid=str(i),values=(m["created"],m["mode"],m["candidates"],m["errors"]))
        self.stats.set(f"{len(self.rows)} fiches · {sum(r['enabled'] for r in self.rows)} actives · {len(self.history)} sessions")
    def select_source(self,event=None):
        sel=self.sources.selection()
        if not sel:return
        self.editing=int(sel[0])
        r=self.rows[self.editing]
        self.merchant.set(r["supplierId"])
        self.url.set(r["url"])
        self.permission.set(r["permission"])
        self.enabled.set(r["enabled"])
    def clear(self):
        self.editing=None
        self.sources.selection_remove(self.sources.selection())
        self.url.set("")
        self.permission.set("")
        self.enabled.set(False)
    def save(self):
        r={"supplierId":self.merchant.get(),"url":self.url.get().strip(),"permission":self.permission.get().strip(),"enabled":self.enabled.get()}
        rows=[dict(x) for x in self.rows]
        if self.editing is None:rows.append(r)
        else:rows[self.editing]=r
        save_sources(ROOT,rows)
        self.rows=rows
        self.clear()
        self.refresh()
    def delete(self):
        if self.editing is None:return
        if not messagebox.askyesno("Supprimer","Retirer cette fiche ? Les sessions restent conservées."):return
        rows=[r for i,r in enumerate(self.rows) if i!=self.editing]
        save_sources(ROOT,rows)
        self.rows=rows
        self.clear()
        self.refresh()
    def import_sources(self):
        f=filedialog.askopenfilename(filetypes=[("JSON","*.json")])
        if not f:return
        if Path(f).stat().st_size>2_000_000:raise ValueError("Fichier trop volumineux")
        data=json.loads(Path(f).read_text(encoding="utf-8"))
        incoming=validate_sources(data["sources"])
        rows=[dict(r) for r in self.rows]
        seen={r["url"] for r in rows}
        for r in incoming:
            if r["url"] not in seen:
                rows.append(dict(r,enabled=False))
                seen.add(r["url"])
        save_sources(ROOT,rows)
        self.rows=rows
        self.clear()
        self.refresh()
    def export_manifest(self):
        data=manifest(self.rows)
        f=filedialog.asksaveasfilename(defaultextension=".json",initialfile="sources-local.json")
        if f:write_json(f,data)
    def launch(self,mode,requested,fn):
        self.busy=True
        for b in self.actions:b.state(["disabled"])
        self.status.set("Collecte en cours… les résultats restent locaux.")
        def work():
            try:
                candidates,errors=fn()
                m=store_session(ROOT,mode,candidates,errors,requested)
                self.results.put(("ok",m))
            except Exception as e:
                try:
                    m=store_session(ROOT,mode,[],[{"url":"","error":str(e)[:300]}],requested)
                    self.results.put(("ok",m))
                except Exception as failure:
                    self.results.put(("error",str(failure)))
        threading.Thread(target=work,daemon=True).start()
    def offline(self):
        supplier,url=self.merchant.get(),self.url.get().strip()
        from catalog_collect import checked_url
        checked_url(supplier,url)
        if not messagebox.askyesno("Droits d'utilisation","Confirmez que vous pouvez utiliser cette fiche HTML."):return
        f=filedialog.askopenfilename(filetypes=[("HTML","*.html *.htm"),("Tous","*")])
        if not f:return
        from tkinter.simpledialog import askstring
        date=askstring("Date du relevé","Date réelle du relevé (AAAA-MM-JJ)",initialvalue=dt.date.today().isoformat())
        if date is None:return
        date=dt.date.fromisoformat(date).isoformat()
        def work():
            if Path(f).stat().st_size>LIMIT:raise ValueError("Fichier trop volumineux")
            return [extract(Path(f).read_text(encoding="utf-8"),supplier,url,date)],[]
        self.launch("html",1,work)
    def live(self):
        data=manifest(self.rows)
        if not messagebox.askyesno("Collecte autorisée",f"Lancer {len(data['sources'])} fiches ? Confirmez les droits de collecte et de réutilisation pour chacune."):return
        self.launch("live",len(data["sources"]),lambda:collect_live(data))
    def poll(self):
        try:
            kind,value=self.results.get_nowait()
            self.busy=False
            for b in self.actions:b.state(["!disabled"])
            self.refresh()
            if kind=="ok":self.status.set(f"Session enregistrée : {value['candidates']} candidat(s), {value['errors']} erreur(s).")
            else:self.status.set("Échec : "+value)
        except queue.Empty:pass
        self.root.after(200,self.poll)
    def selected_run(self):
        sel=self.runs.selection()
        if not sel:raise ValueError("Sélectionnez une session.")
        return ROOT/"sessions"/(self.history[int(sel[0])]["id"]+".json")
    def show_run(self,event=None):
        if not self.runs.selection():return
        try:
            data=json.loads(self.selected_run().read_text(encoding="utf-8"))
            lines=[f"{c['name']} · {c['price'] if c['price'] is not None else 'Prix inconnu'} · {c['url']}" for c in data["candidates"]]
            lines+=["ERREUR : "+e["url"]+" — "+e["error"] for e in data["errors"]]
            self.details.configure(state="normal")
            self.details.delete("1.0","end")
            self.details.insert("1.0","\n".join(lines))
            self.details.configure(state="disabled")
        except (ValueError,OSError,KeyError) as e:self.status.set(str(e))
    def export_run(self):
        src=self.selected_run()
        f=filedialog.asksaveasfilename(defaultextension=".json",initialfile=src.name)
        if f:shutil.copyfile(src,f)
    def open_folder(self):
        path=ROOT/"sessions"
        path.mkdir(parents=True,exist_ok=True)
        if os.name=="nt":os.startfile(path)
        else:messagebox.showinfo("Sessions",str(path))
    def close(self):
        if self.busy:
            messagebox.showinfo("Collecte","Une session est en cours ; fermeture bloquée pour conserver le résultat.")
        else:self.root.destroy()

if __name__=="__main__":
    root=tk.Tk()
    try:
        App(root)
    except Exception as e:
        messagebox.showerror("Plankeo",str(e))
        root.destroy()
    else:
        root.mainloop()
