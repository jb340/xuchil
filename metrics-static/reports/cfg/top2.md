# CFG 2: `POST` — `src/app/api/process-runs/[id]/finish/route.ts` (línea 11)

| Métrica | Valor |
|---|---|
| Nodos N | 128 |
| Aristas E | 166 |
| Componentes P | 1 |
| **V(G) = E − N + 2P** | 166 − 128 + 2·1 = **40** |
| Nodos predicado π | 39 |
| **V(G) = π + 1** | 39 + 1 = **40** |

## Nodos predicado

| # | Línea | Decisión |
|---|---|---|
| P1 | 16 | `if isNaN(runId)` |
| P2 | 32 | `try/catch ` |
| P3 | 50 | `if !run` |
| P4 | 58 | `if incompleteSteps` |
| P5 | 67 | `?? : body.goodOutputQty` |
| P6 | 68 | `?? : body.scrapQty` |
| P7 | 70 | `?. body.packageType?.trim` |
| P8 | 70 | `\|\| : body.packageType?.trim()` |
| P9 | 72 | `&& : body.contentPerPackage != nu` |
| P10 | 72 | `?: body.contentPerPackage != null` |
| P11 | 76 | `&& : body.packageContentUnitId !=` |
| P12 | 76 | `?: body.packageContentUnitId != n` |
| P13 | 79 | `?: packageContentUnitId` |
| P14 | 82 | `?: wasPackaged` |
| P15 | 83 | `\|\| : packageType` |
| P16 | 83 | `?? : contentPerPackage` |
| P17 | 83 | `?. packageContentUnit?.name` |
| P18 | 83 | `?? : packageContentUnit?.name` |
| P19 | 85 | `?. body.notes?.trim` |
| P20 | 90 | `?? : body.outputUnitId` |
| P21 | 90 | `?? : body.outputUnitId ?? variant` |
| P22 | 101 | `\|\| : mergedNotes` |
| P23 | 106 | `&& : goodOutputQty > 0` |
| P24 | 106 | `if goodOutputQty > 0 && outputUnitId` |
| P25 | 114 | `if !inventoryItem` |
| P26 | 135 | `?. outputUnit?.factorToBase` |
| P27 | 135 | `?? : outputUnit?.factorToBase` |
| P28 | 136 | `?. packageContentUnit?.factorToBa` |
| P29 | 136 | `?? : packageContentUnit?.factorTo` |
| P30 | 136 | `?. variant.contentUnit?.factorToB` |
| P31 | 136 | `?? : packageContentUnit?.factorTo` |
| P32 | 138 | `?: wasPackaged` |
| P33 | 139 | `?? : contentPerPackage` |
| P34 | 140 | `&& : variant.netContent` |
| P35 | 140 | `?: variant.netContent && Number(v` |
| P36 | 145 | `if effectiveContentPerPackage` |
| P37 | 148 | `?: packageSizeInBase > 0` |
| P38 | 150 | `?? : variant.defaultUnitId` |
| P39 | 179 | `try/catch error` |

## Grafo de flujo de control (nodos secuenciales fusionados; rombos = predicados)

```mermaid
flowchart TD
  n0(["INICIO"])
  n1(["FIN"])
  n2["L15: const runId = parseInt await cont"]
  n3{"L16: if isNaN runId"}
  n4["L16: then return idError 'process run'"]
  n6["L16: let body: goodOutputQty?: number"]
  n8{"L32: try/catch"}
  n9["L30: try body = await req.json"]
  n11["L32: bloque catch"]
  n12["L30: fin try"]
  n13{"L179: try/catch error"}
  n14["L36: try const run = await prisma.processRu"]
  n16{"L50: if !run"}
  n17["L50: then return notFoundError 'process run"]
  n19["L50: const incompleteSteps = run.stepEx"]
  n21{"L58: if incompleteSteps"}
  n22["L58: then return NextResponse.json error"]
  n24["L58: const now = new Date const variant = run.productVariant"]
  n28{"L67: ?? : body.goodOutputQty"}
  n29["L67: eval: 0"]
  n30["L67: const scrapQty = body.scrapQty ??"]
  n32{"L68: ?? : body.scrapQty"}
  n33["L68: eval: 0"]
  n34["L68: const wasPackaged = Boolean body.w const packageType = bod"]
  n37{"L70: ?. body.packageType?.trim"}
  n38["L70: acceso definido"]
  n39(("•"))
  n40{"L70: : body.packageType?.trim"}
  n41["L70: eval: null"]
  n42["L70: const contentPerPackage = body.con"]
  n44{"L72: && : body.contentPerPackage != nu"}
  n45["L72: eval: body.contentPerPackage 0"]
  n46(("•"))
  n47{"L72: ?: body.contentPerPackage != null"}
  n48["L73: body.contentPerPackage"]
  n49["L74: null"]
  n50["L72: const packageContentUnitId = body."]
  n52{"L76: && : body.packageContentUnitId !="}
  n53["L76: eval: body.packageContentUnitId"]
  n54(("•"))
  n55{"L76: ?: body.packageContentUnitId != n"}
  n56["L77: body.packageContentUnitId"]
  n57["L78: null"]
  n58["L76: const packageContentUnit = package"]
  n60{"L79: ?: packageContentUnitId"}
  n61["L80: await prisma.unit.findUnique"]
  n62["L81: null"]
  n63["L79: const packagingNote = wasPackaged"]
  n65{"L82: ?: wasPackaged"}
  n66["L83: 'Empaque: $ packageType '"]
  n67{"L83: : packageType"}
  n68["L83: eval: 'Sin tipo'"]
  n69(("•"))
  n70{"L83: ?? : contentPerPackage"}
  n71["L83: eval: 'No definido'"]
  n72(("•"))
  n73{"L83: ?. packageContentUnit?.name"}
  n74["L83: acceso definido"]
  n75(("•"))
  n76{"L83: ?? : packageContentUnit?.name"}
  n77["L83: eval: ''"]
  n78(("•"))
  n79["L84: 'Empaque: No.'"]
  n80["L82: const mergedNotes = body.notes?.t"]
  n82{"L85: ?. body.notes?.trim"}
  n83["L85: acceso definido"]
  n84["L85: const outputUnitId = body.outputUn"]
  n86{"L90: ?? : body.outputUnitId"}
  n87["L90: eval: variant.contentUnitId"]
  n88(("•"))
  n89{"L90: ?? : body.outputUnitId ?? variant"}
  n90["L90: eval: variant.defaultUnitId"]
  n91["L90: const finishedRun = await prisma.p"]
  n93{"L101: : mergedNotes"}
  n94["L101: eval: null"]
  n95(("•"))
  n96{"L106: && : goodOutputQty 0"}
  n97["L106: eval: outputUnitId"]
  n98(("•"))
  n99{"L106: if goodOutputQty 0 && outputUnitId"}
  n100["L106: then let inventoryItem = await prisma.i"]
  n102{"L114: if !inventoryItem"}
  n103["L114: then inventoryItem = await prisma.inven"]
  n105["L114: let inventoryQty = goodOutputQty let inventoryUnitId = ou"]
  n110{"L135: ?. outputUnit?.factorToBase"}
  n111["L135: acceso definido"]
  n112(("•"))
  n113{"L135: ?? : outputUnit?.factorToBase"}
  n114["L135: eval: 1"]
  n115["L135: const packageFactor = Number packa"]
  n117{"L136: ?. packageContentUnit?.factorToBa"}
  n118["L136: acceso definido"]
  n119(("•"))
  n120{"L136: ?? : packageContentUnit?.factorTo"}
  n121["L136: eval: variant.contentUnit?.factorT"]
  n122{"L136: ?. variant.contentUnit?.factorToB"}
  n123["L136: acceso definido"]
  n124(("•"))
  n125(("•"))
  n126{"L136: ?? : packageContentUnit?.factorTo"}
  n127["L136: eval: 1"]
  n128["L136: const effectiveContentPerPackage ="]
  n130{"L138: ?: wasPackaged"}
  n131["L139: contentPerPackage ?? varian"]
  n132{"L139: ?? : contentPerPackage"}
  n133["L140: eval: variant.netContent && Numbe"]
  n134{"L140: && : variant.netContent"}
  n135["L140: eval: Number variant.netContent"]
  n136(("•"))
  n137{"L140: ?: variant.netContent && Number v"}
  n138["L141: Number variant.netContent"]
  n139["L142: null"]
  n140(("•"))
  n141(("•"))
  n142["L143: null"]
  n143(("•"))
  n144{"L145: if effectiveContentPerPackage"}
  n145["L145: then const totalInBase = goodOutputQty const packageSiz"]
  n149{"L148: ?: packageSizeInBase 0"}
  n150["L148: Math.floor totalInBase / pac"]
  n151["L148: 0"]
  n152["L148: inventoryUnitId = variant.defaultU"]
  n154{"L150: ?? : variant.defaultUnitId"}
  n155["L150: eval: outputUnitId"]
  n156(("•"))
  n157["L145: const lot = await prisma.inventory await prisma.inventoryM"]
  n160["L106: return NextResponse.json finished"]
  n162["L179: bloque catch return serverError 'process run',"]
  n0 --> n2
  n2 --> n3
  n3 -->|V| n4
  n4 --> n1
  n3 -->|F| n6
  n6 --> n8
  n8 -->|sin excepción| n9
  n8 -->|excepción| n11
  n9 --> n12
  n11 --> n12
  n12 --> n13
  n13 -->|sin excepción| n14
  n14 --> n16
  n16 -->|V| n17
  n17 --> n1
  n16 -->|F| n19
  n19 --> n21
  n21 -->|V| n22
  n22 --> n1
  n21 -->|F| n24
  n24 --> n28
  n28 -->|evalúa| n29
  n29 --> n30
  n28 -->|corto| n30
  n30 --> n32
  n32 -->|evalúa| n33
  n33 --> n34
  n32 -->|corto| n34
  n34 --> n37
  n37 -->|≠null| n38
  n38 --> n39
  n37 -->|null| n39
  n39 --> n40
  n40 -->|evalúa| n41
  n41 --> n42
  n40 -->|corto| n42
  n42 --> n44
  n44 -->|evalúa| n45
  n45 --> n46
  n44 -->|corto| n46
  n46 --> n47
  n47 -->|V| n48
  n47 -->|F| n49
  n48 --> n50
  n49 --> n50
  n50 --> n52
  n52 -->|evalúa| n53
  n53 --> n54
  n52 -->|corto| n54
  n54 --> n55
  n55 -->|V| n56
  n55 -->|F| n57
  n56 --> n58
  n57 --> n58
  n58 --> n60
  n60 -->|V| n61
  n60 -->|F| n62
  n61 --> n63
  n62 --> n63
  n63 --> n65
  n65 -->|V| n66
  n66 --> n67
  n67 -->|evalúa| n68
  n68 --> n69
  n67 -->|corto| n69
  n69 --> n70
  n70 -->|evalúa| n71
  n71 --> n72
  n70 -->|corto| n72
  n72 --> n73
  n73 -->|≠null| n74
  n74 --> n75
  n73 -->|null| n75
  n75 --> n76
  n76 -->|evalúa| n77
  n77 --> n78
  n76 -->|corto| n78
  n65 -->|F| n79
  n78 --> n80
  n79 --> n80
  n80 --> n82
  n82 -->|≠null| n83
  n83 --> n84
  n82 -->|null| n84
  n84 --> n86
  n86 -->|evalúa| n87
  n87 --> n88
  n86 -->|corto| n88
  n88 --> n89
  n89 -->|evalúa| n90
  n90 --> n91
  n89 -->|corto| n91
  n91 --> n93
  n93 -->|evalúa| n94
  n94 --> n95
  n93 -->|corto| n95
  n95 --> n96
  n96 -->|evalúa| n97
  n97 --> n98
  n96 -->|corto| n98
  n98 --> n99
  n99 -->|V| n100
  n100 --> n102
  n102 -->|V| n103
  n103 --> n105
  n102 -->|F| n105
  n105 --> n110
  n110 -->|≠null| n111
  n111 --> n112
  n110 -->|null| n112
  n112 --> n113
  n113 -->|evalúa| n114
  n114 --> n115
  n113 -->|corto| n115
  n115 --> n117
  n117 -->|≠null| n118
  n118 --> n119
  n117 -->|null| n119
  n119 --> n120
  n120 -->|evalúa| n121
  n121 --> n122
  n122 -->|≠null| n123
  n123 --> n124
  n122 -->|null| n124
  n124 --> n125
  n120 -->|corto| n125
  n125 --> n126
  n126 -->|evalúa| n127
  n127 --> n128
  n126 -->|corto| n128
  n128 --> n130
  n130 -->|V| n131
  n131 --> n132
  n132 -->|evalúa| n133
  n133 --> n134
  n134 -->|evalúa| n135
  n135 --> n136
  n134 -->|corto| n136
  n136 --> n137
  n137 -->|V| n138
  n137 -->|F| n139
  n138 --> n140
  n139 --> n140
  n140 --> n141
  n132 -->|corto| n141
  n130 -->|F| n142
  n141 --> n143
  n142 --> n143
  n143 --> n144
  n144 -->|V| n145
  n145 --> n149
  n149 -->|V| n150
  n149 -->|F| n151
  n150 --> n152
  n151 --> n152
  n152 --> n154
  n154 -->|evalúa| n155
  n155 --> n156
  n154 -->|corto| n156
  n156 --> n157
  n144 -->|F| n157
  n157 --> n160
  n99 -->|F| n160
  n160 --> n1
  n13 -->|excepción| n162
  n162 --> n1
  classDef p fill:#fde68a,stroke:#b45309;
  class n3,n8,n13,n16,n21,n28,n32,n37,n40,n44,n47,n52,n55,n60,n65,n67,n70,n73,n76,n82,n86,n89,n93,n96,n99,n102,n110,n113,n117,n120,n122,n126,n130,n132,n134,n137,n144,n149,n154 p;
```
