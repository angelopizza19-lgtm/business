"""Zeichnet die zwei Bilder fuer ERGEBNIS.md aus ergebnisse/*.csv (braucht pandas, matplotlib)."""
import pandas as pd, matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt, matplotlib.dates as md, os
Z = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ergebnisse"); BLAU, ORANGE, TXT, TX2, GR = "#257de0", "#f47230", "#191919", "#666666", "#e6e6e6"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 11, "text.color": TXT, "axes.edgecolor": GR, "xtick.color": TX2, "ytick.color": TX2, "axes.spines.top": False, "axes.spines.right": False})
t = pd.read_csv(f"{Z}/alle_varianten.csv"); f = t[(t.familie == "fix") & t.parameter.str.contains('"a": 0.5, "b": 0.45')]
v = f[f.fuellmodell == "vorsichtig"].set_index("serie"); o = f[f.fuellmodell == "optimistisch"].set_index("serie"); v = v.sort_values("test_beide"); noetig = (-v.test_pnl_eine / (v.test_pnl_beide - v.test_pnl_eine)).mean() * 100
fig, a = plt.subplots(figsize=(9, 4.6), dpi=150); y = range(len(v))
a.hlines(y, v.test_beide * 100, o.loc[v.index].test_beide * 100, color=GR, lw=4, zorder=1)
a.scatter(v.test_beide * 100, y, s=80, color=BLAU, zorder=3, label="vorsichtig gerechnet (realistisch)", edgecolor="white", lw=1.5); a.scatter(o.loc[v.index].test_beide * 100, y, s=80, color=ORANGE, marker="D", zorder=3, label="optimistisch gerechnet", edgecolor="white", lw=1.5)
a.axvline(noetig, color=TXT, lw=1.5); a.text(noetig + .4, -.35, f"nötig: {noetig:.0f} %", va="center", fontsize=11)
for i, (s, r) in enumerate(v.iterrows()): a.text(r.test_beide * 100 - .7, i, f"{r.test_beide * 100:.0f}", ha="right", va="center", color=TX2, fontsize=10)
a.set_yticks(list(y), [s.upper().replace("M", "m") for s in v.index]); a.set_xlim(68, 97); a.set_ylim(-.8, len(v) - .4); a.set_xlabel("Märkte, in denen BEIDE Seiten gekauft wurden (%)", color=TX2); a.grid(axis="x", color=GR, lw=.8); a.set_axisbelow(True); a.tick_params(length=0); a.spines["left"].set_visible(False)
fig.suptitle("«45 + 50 Cent» füllt zu selten beide Seiten", x=.02, ha="left", fontsize=14, fontweight="bold"); a.set_title("Test 16.11.–27.12.2026, echte Orderbücher, 20 Anteile je Seite", loc="left", fontsize=10, color=TX2, x=-.105)
a.legend(frameon=False, loc="upper center", bbox_to_anchor=(.45, -.16), ncol=2, fontsize=10); fig.savefig(f"{Z}/bild1_beide_seiten.png", bbox_inches="tight", facecolor="white"); plt.close(fig)
k = pd.read_csv(f"{Z}/tageskurve_test.csv", parse_dates=["tag"]).set_index("tag").cumsum(); fig, a = plt.subplots(figsize=(9, 4.4), dpi=150)
a.axhline(0, color=TX2, lw=1.2); a.plot(k.index, k["45+50"], color=ORANGE, lw=2); a.plot(k.index, k["beste"], color=BLAU, lw=2); e = k.index[-1] + pd.Timedelta(days=.7)
a.text(e, k["45+50"].iloc[-1], f"«45 + 50»\nBTC 5 Min\n{k['45+50'].iloc[-1]:+,.0f} $".replace(",", "'"), va="center", fontsize=10); a.text(e, k["beste"].iloc[-1] + 330, f"Beste Variante\nETH 15 Min {k['beste'].iloc[-1]:+,.0f} $", va="center", fontsize=10); a.text(e, -330, "Nichts tun  0 $", va="center", fontsize=10, color=TX2)
a.grid(axis="y", color=GR, lw=.8); a.set_axisbelow(True); a.tick_params(length=0); a.xaxis.set_major_formatter(md.DateFormatter("%d.%m.")); a.yaxis.set_major_formatter(lambda x, p: f"{x:,.0f} $".replace(",", "'")); a.spines["left"].set_visible(False); a.set_xlim(k.index[0], k.index[-1])
fig.suptitle("Spielgeld-Gewinn im Testzeitraum, aufsummiert", x=.02, ha="left", fontsize=14, fontweight="bold"); a.set_title("20 Anteile je Seite (ca. $19 je Markt), vorsichtige Füllung, heutige Gebühren", loc="left", fontsize=10, color=TX2, x=-.09)
fig.savefig(f"{Z}/bild2_testkurve.png", bbox_inches="tight", facecolor="white"); print("noetig", noetig, k.iloc[-1].to_dict())
