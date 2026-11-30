# Native spatial navigation evidence

| Configuration | Policy and build evidence | On-screen release gate |
| --- | --- | --- |
| Ordinary iPhone and Android phone, portrait and landscape | automated: placement + route registry with exactly five stable native triggers | NOT VERIFIED: current device build, native tabs, checkout, accessibility |
| iPhone Duo closed, unfolded landscape, unfolded portrait, partly open, multitasking | automated: policy can represent native ownership without simultaneously drawing an app rail; installed API audit; current default stays app-owned | NOT VERIFIED: system edge, drawer-only host, native toolbar, portrait exception and continuity. Do not turn on system ownership |
| iPad portrait, landscape, split | automated: tablet policy keeps app-owned rail and puts Menu at its foot; Swift layout tests | NOT VERIFIED: rendered rail spacing, focus, Liquid Glass/reduced transparency |
| Android foldables: Galaxy Z Fold, Pixel Fold, Surface Duo; cover, inner and intermediate postures | automated: closed/partially open/open layout cases preserve right rail; native symbol inventory | NOT VERIFIED: named emulators/hardware, predictive Back, TalkBack and state retention |
| Android tablets, portrait/landscape/compact | automated: persistent rail, foot menu and app-theme config introspection | NOT VERIFIED: on-screen Material 3, 20/40 spacing and input |
| Mobile and desktop web; 840 px transition | automated: route parity and framework-independent shell/adaptive policy | NOT VERIFIED for hardware; browser results only count where separately recorded |
| Every device | automated coverage checks the branch passes typed navigation, path parity and layout where runs are recorded | NOT VERIFIED: performance measurements, full accessibility, cross-posture continuation, sensitive journeys and signed payments |

Before release, capture an identified build, OS, posture, screen, and command/result on [W2's device checklist](../evidence/W2/DEVICES.md). Do not use the earlier handoff's iPhone screenshot as proof of this change or of system navigation. No performance number is inferred from source.
