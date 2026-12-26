"""Диаграмма для отчёта: демонстрация дефекта расчёта прибыли при возврате (смок-тест)."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

plt.rcParams["font.family"] = "DejaVu Sans"
plt.rcParams["axes.unicode_minus"] = False

import os
os.makedirs("/home/z/my-project/scripts/assets", exist_ok=True)

fig, ax = plt.subplots(figsize=(8, 4.2), constrained_layout=True)
labels = ["Фактическая прибыль\n(продано 2, возвращено 1)", "Показывает отчёт\n(двойное вычитание)"]
vals = [50, 0]
colors = ["#529286", "#B0413E"]
bars = ax.bar(labels, vals, color=colors, width=0.45)
ax.set_ylabel("Прибыль, ₽")
ax.set_ylim(0, 62)
ax.grid(True, axis="y", alpha=0.3)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
for b, v in zip(bars, vals):
    ax.text(b.get_x() + b.get_width() / 2, v + 1.5, f"{v} ₽", ha="center",
            fontsize=13, fontweight="bold", color="#1C2A3D")
plt.savefig("/home/z/my-project/scripts/assets/fig1_profit.png", dpi=200)
print("saved fig1_profit.png")
