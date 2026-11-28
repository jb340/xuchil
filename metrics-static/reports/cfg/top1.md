# CFG 1: `POST` — `src/app/api/step-executions/[stepId]/[action]/route.ts` (línea 10)

| Métrica | Valor |
|---|---|
| Nodos N | 127 |
| Aristas E | 167 |
| Componentes P | 1 |
| **V(G) = E − N + 2P** | 167 − 127 + 2·1 = **42** |
| Nodos predicado π | 41 |
| **V(G) = π + 1** | 41 + 1 = **42** |

## Nodos predicado

| # | Línea | Decisión |
|---|---|---|
| P1 | 15 | `if isNaN(stepId)` |
| P2 | 20 | `if !validActions.includes(action)` |
| P3 | 27 | `?. payload?.workerId` |
| P4 | 27 | `?? : payload?.workerId` |
| P5 | 41 | `if !currentStep` |
| P6 | 52 | `case 'start'` |
| P7 | 53 | `if currentStep.status !== StepStatus.PEND` |
| P8 | 61 | `&& : startBody` |
| P9 | 61 | `if startBody && Array.isArray(startBody.m` |
| P10 | 63 | `for…of startBody.materials` |
| P11 | 64 | `if typeof m?.rawMaterialId === 'number' &` |
| P12 | 65 | `?. m?.rawMaterialId` |
| P13 | 65 | `&& : typeof m?.rawMaterialId === ` |
| P14 | 65 | `&& : typeof m?.rawMaterialId === ` |
| P15 | 66 | `?. m?.qty` |
| P16 | 67 | `?. m?.unitId` |
| P17 | 73 | `try/catch ` |
| P18 | 123 | `try/catch err` |
| P19 | 124 | `if err instanceof InsufficientStockError` |
| P20 | 138 | `case 'resume'` |
| P21 | 139 | `if runStatus !== ProcessStatus.PAUSED` |
| P22 | 142 | `if currentStep.status !== StepStatus.BLOC` |
| P23 | 151 | `if !activePause` |
| P24 | 167 | `case 'pause'` |
| P25 | 168 | `if currentStep.status !== StepStatus.IN_P` |
| P26 | 176 | `try/catch ` |
| P27 | 180 | `if !result.success` |
| P28 | 188 | `if runStatus !== ProcessStatus.PAUSED` |
| P29 | 208 | `case 'finish'` |
| P30 | 209 | `&& : currentStep.status !== StepS` |
| P31 | 209 | `if currentStep.status !== StepStatus.IN_P` |
| P32 | 213 | `if currentStep.status === StepStatus.BLOC` |
| P33 | 218 | `if openPause` |
| P34 | 224 | `if runStatus === ProcessStatus.PAUSED` |
| P35 | 238 | `for…of completedPauses` |
| P36 | 239 | `&& : pause.endedAt` |
| P37 | 239 | `if pause.endedAt && pause.startedAt` |
| P38 | 243 | `?: startedAt` |
| P39 | 246 | `if overlapEnd > overlapStart` |
| P40 | 252 | `?: currentStep.startedAt` |
| P41 | 272 | `try/catch error` |

## Grafo de flujo de control (nodos secuenciales fusionados; rombos = predicados)

```mermaid
flowchart TD
  n0(["INICIO"])
  n1(["FIN"])
  n2["L14: const stepId = parseInt await con"]
  n3{"L15: if isNaN stepId"}
  n4["L15: then return idError 'step execution'"]
  n6["L15: const action = await context.p const validActions = '"]
  n9{"L20: if !validActions.includes action"}
  n10["L20: then return NextResponse.json error:"]
  n12(("•"))
  n13{"L272: try/catch error"}
  n14["L24: try const now = new Date const payload = await verify"]
  n18{"L27: ?. payload?.workerId"}
  n19["L27: acceso definido"]
  n20(("•"))
  n21{"L27: ?? : payload?.workerId"}
  n22["L27: eval: null"]
  n23["L27: const currentStep = await prisma.s"]
  n25{"L41: if !currentStep"}
  n26["L41: then return notFoundError 'step execut"]
  n28["L41: let newStatus: StepStatus let updateData: startedAt?: D"]
  n34["L51: fin switch const updated = await prisma.stepE return Nex"]
  n35{"L52: case 'start'"}
  n36["L52: cuerpo case 'start'"]
  n37{"L138: case 'resume'"}
  n38["L138: cuerpo case 'resume'"]
  n39{"L167: case 'pause'"}
  n40["L167: cuerpo case 'pause'"]
  n41{"L208: case 'finish'"}
  n42["L208: cuerpo case 'finish'"]
  n43["L257: default return NextResponse.json error:"]
  n44{"L53: if currentStep.status !== StepStatus.PEND"}
  n45["L53: then return NextResponse.json error:"]
  n47["L53: let actualByMaterial: Map number,"]
  n49{"L73: try/catch"}
  n50["L59: try const startBody = await _req.json"]
  n52{"L61: && : startBody"}
  n53["L61: eval: Array.isArray startBody.mate"]
  n54(("•"))
  n55{"L61: if startBody && Array.isArray startBody.m"}
  n56["L61: then actualByMaterial = new Map"]
  n58["L63: fin ciclo"]
  n59{"L63: for…of startBody.materials"}
  n60["L63: cuerpo ciclo"]
  n61{"L65: ?. m?.rawMaterialId"}
  n62["L65: acceso definido"]
  n63(("•"))
  n64{"L65: && : typeof m?.rawMaterialId ==="}
  n65["L66: eval: typeof m?.qty === 'number'"]
  n66{"L66: ?. m?.qty"}
  n67["L66: acceso definido"]
  n68(("•"))
  n69(("•"))
  n70{"L65: && : typeof m?.rawMaterialId ==="}
  n71["L67: eval: typeof m?.unitId === 'number"]
  n72{"L67: ?. m?.unitId"}
  n73["L67: acceso definido"]
  n74(("•"))
  n75(("•"))
  n76{"L64: if typeof m?.rawMaterialId === 'number' &"}
  n77["L68: then actualByMaterial.set m.rawMaterial"]
  n79(("•"))
  n80(("•"))
  n81["L73: bloque catch"]
  n82["L59: fin try"]
  n83{"L123: try/catch err"}
  n84["L77: try const updatedStep = await prisma.$ return NextRespon"]
  n87["L123: bloque catch"]
  n88{"L124: if err instanceof InsufficientStockError"}
  n89["L124: then return NextResponse.json error"]
  n91["L124: throw err"]
  n93{"L139: if runStatus !== ProcessStatus.PAUSED"}
  n94["L139: then return NextResponse.json error:"]
  n96(("•"))
  n97{"L142: if currentStep.status !== StepStatus.BLOC"}
  n98["L142: then return NextResponse.json error:"]
  n100["L142: newStatus = StepStatus.IN_PROGRESS const activePause = awa"]
  n103{"L151: if !activePause"}
  n104["L151: then return NextResponse.json error:"]
  n106["L151: await prisma.$transaction prisma"]
  n108{"L168: if currentStep.status !== StepStatus.IN_P"}
  n109["L168: then return NextResponse.json error:"]
  n111["L168: newStatus = StepStatus.BLOCKED let body: unknown"]
  n114{"L176: try/catch"}
  n115["L174: try body = await _req.json fin try const result = p"]
  n117["L176: bloque catch return NextResponse.json error:"]
  n121{"L180: if !result.success"}
  n122["L180: then const formattedErr = z.flattenErro return NextRespo"]
  n125["L180: const validBody = result.data const txOps ="]
  n128{"L188: if runStatus !== ProcessStatus.PAUSED"}
  n129["L188: then txOps.push prisma.processRun.upda"]
  n131["L188: txOps.push prisma.processPause.cr await prisma.$transacti"]
  n134{"L209: && : currentStep.status !== StepS"}
  n135["L209: eval: currentStep.status !== StepS"]
  n136(("•"))
  n137{"L209: if currentStep.status !== StepStatus.IN_P"}
  n138["L209: then return NextResponse.json error:"]
  n140(("•"))
  n141{"L213: if currentStep.status === StepStatus.BLOC"}
  n142["L213: then const openPause = await prisma.pro"]
  n144{"L218: if openPause"}
  n145["L218: then await prisma.processPause.update"]
  n147(("•"))
  n148{"L224: if runStatus === ProcessStatus.PAUSED"}
  n149["L224: then await prisma.processRun.update w"]
  n151(("•"))
  n152["L213: const startedAt = currentStep.star const finishedAt = now"]
  n157["L238: fin ciclo const totalTimeMs = finishedAt.get"]
  n158{"L238: for…of completedPauses"}
  n159["L238: cuerpo ciclo"]
  n160{"L239: && : pause.endedAt"}
  n161["L239: eval: pause.startedAt"]
  n162(("•"))
  n163{"L239: if pause.endedAt && pause.startedAt"}
  n164["L239: then const pauseStart = pause.startedAt const pauseEnd ="]
  n168{"L243: ?: startedAt"}
  n169["L243: startedAt.getTime"]
  n170["L243: 0"]
  n171["L243: const overlapEnd = Math.min finish"]
  n173{"L246: if overlapEnd overlapStart"}
  n174["L246: then const overLapDuration = overlapEnd totalPausedMs +="]
  n177(("•"))
  n178(("•"))
  n180{"L252: ?: currentStep.startedAt"}
  n181["L252: currentStep.startedAt.getTim"]
  n182["L252: now.getTime"]
  n183["L252: const actualDurationMin = Math.rou newStatus = StepStatus."]
  n190["L272: bloque catch return serverError 'step executio"]
  n0 --> n2
  n2 --> n3
  n3 -->|V| n4
  n4 --> n1
  n3 -->|F| n6
  n6 --> n9
  n9 -->|V| n10
  n10 --> n1
  n9 -->|F| n12
  n12 --> n13
  n13 -->|sin excepción| n14
  n14 --> n18
  n18 -->|≠null| n19
  n19 --> n20
  n18 -->|null| n20
  n20 --> n21
  n21 -->|evalúa| n22
  n22 --> n23
  n21 -->|corto| n23
  n23 --> n25
  n25 -->|V| n26
  n26 --> n1
  n25 -->|F| n28
  n28 --> n35
  n35 -->|V| n36
  n35 --> n37
  n37 -->|V| n38
  n37 --> n39
  n39 -->|V| n40
  n39 --> n41
  n41 -->|V| n42
  n41 -->|F| n43
  n36 --> n44
  n44 -->|V| n45
  n45 --> n1
  n44 -->|F| n47
  n47 --> n49
  n49 -->|sin excepción| n50
  n50 --> n52
  n52 -->|evalúa| n53
  n53 --> n54
  n52 -->|corto| n54
  n54 --> n55
  n55 -->|V| n56
  n56 --> n59
  n59 -->|V| n60
  n60 --> n61
  n61 -->|≠null| n62
  n62 --> n63
  n61 -->|null| n63
  n63 --> n64
  n64 -->|evalúa| n65
  n65 --> n66
  n66 -->|≠null| n67
  n67 --> n68
  n66 -->|null| n68
  n68 --> n69
  n64 -->|corto| n69
  n69 --> n70
  n70 -->|evalúa| n71
  n71 --> n72
  n72 -->|≠null| n73
  n73 --> n74
  n72 -->|null| n74
  n74 --> n75
  n70 -->|corto| n75
  n75 --> n76
  n76 -->|V| n77
  n77 --> n79
  n76 -->|F| n79
  n79 --> n59
  n59 -->|F| n58
  n58 --> n80
  n55 -->|F| n80
  n49 -->|excepción| n81
  n80 --> n82
  n81 --> n82
  n82 --> n83
  n83 -->|sin excepción| n84
  n84 --> n1
  n83 -->|excepción| n87
  n87 --> n88
  n88 -->|V| n89
  n89 --> n1
  n88 -->|F| n91
  n91 --> n1
  n38 --> n93
  n93 -->|V| n94
  n94 --> n1
  n93 -->|F| n96
  n96 --> n97
  n97 -->|V| n98
  n98 --> n1
  n97 -->|F| n100
  n100 --> n103
  n103 -->|V| n104
  n104 --> n1
  n103 -->|F| n106
  n40 --> n108
  n108 -->|V| n109
  n109 --> n1
  n108 -->|F| n111
  n111 --> n114
  n114 -->|sin excepción| n115
  n114 -->|excepción| n117
  n117 --> n1
  n115 --> n121
  n121 -->|V| n122
  n122 --> n1
  n121 -->|F| n125
  n125 --> n128
  n128 -->|V| n129
  n129 --> n131
  n128 -->|F| n131
  n42 --> n134
  n134 -->|evalúa| n135
  n135 --> n136
  n134 -->|corto| n136
  n136 --> n137
  n137 -->|V| n138
  n138 --> n1
  n137 -->|F| n140
  n140 --> n141
  n141 -->|V| n142
  n142 --> n144
  n144 -->|V| n145
  n145 --> n147
  n144 -->|F| n147
  n147 --> n148
  n148 -->|V| n149
  n149 --> n151
  n148 -->|F| n151
  n151 --> n152
  n141 -->|F| n152
  n152 --> n158
  n158 -->|V| n159
  n159 --> n160
  n160 -->|evalúa| n161
  n161 --> n162
  n160 -->|corto| n162
  n162 --> n163
  n163 -->|V| n164
  n164 --> n168
  n168 -->|V| n169
  n168 -->|F| n170
  n169 --> n171
  n170 --> n171
  n171 --> n173
  n173 -->|V| n174
  n174 --> n177
  n173 -->|F| n177
  n177 --> n178
  n163 -->|F| n178
  n178 --> n158
  n158 -->|F| n157
  n157 --> n180
  n180 -->|V| n181
  n180 -->|F| n182
  n181 --> n183
  n182 --> n183
  n43 --> n1
  n106 --> n34
  n131 --> n34
  n183 --> n34
  n34 --> n1
  n13 -->|excepción| n190
  n190 --> n1
  classDef p fill:#fde68a,stroke:#b45309;
  class n3,n9,n13,n18,n21,n25,n35,n37,n39,n41,n44,n49,n52,n55,n59,n61,n64,n66,n70,n72,n76,n83,n88,n93,n97,n103,n108,n114,n121,n128,n134,n137,n141,n144,n148,n158,n160,n163,n168,n173,n180 p;
```
