# CFG 3: `PUT › callback de prisma.$transaction()` — `src/app/api/orders/[id]/status/route.ts` (línea 66)

| Métrica | Valor |
|---|---|
| Nodos N | 90 |
| Aristas E | 118 |
| Componentes P | 1 |
| **V(G) = E − N + 2P** | 118 − 90 + 2·1 = **30** |
| Nodos predicado π | 29 |
| **V(G) = π + 1** | 29 + 1 = **30** |

## Nodos predicado

| # | Línea | Decisión |
|---|---|---|
| P1 | 68 | `&& : newStatus === 'DELIVERED'` |
| P2 | 68 | `if newStatus === 'DELIVERED' && existingO` |
| P3 | 71 | `for…of existingOrder.orderItems` |
| P4 | 72 | `?? : item.quantity` |
| P5 | 73 | `if requestedQty <= 0` |
| P6 | 89 | `for…of lots` |
| P7 | 90 | `if remaining <= 0` |
| P8 | 91 | `?? : lot.qtyOnHand` |
| P9 | 92 | `if available <= 0` |
| P10 | 103 | `?? : lot.unitId` |
| P11 | 103 | `?? : lot.unitId ?? item.unitId` |
| P12 | 103 | `?? : lot.unitId ?? item.unitId ??` |
| P13 | 105 | `?. item.productVariant?.defaultUn` |
| P14 | 106 | `?. fallbackUnit?.id` |
| P15 | 108 | `if unitId` |
| P16 | 126 | `if remaining > 0` |
| P17 | 128 | `?. item.productVariant?.product` |
| P18 | 128 | `?. item.productVariant?.product?.` |
| P19 | 129 | `?. item.productVariant?.name` |
| P20 | 131 | `&& : baseName` |
| P21 | 131 | `?: baseName && variantName` |
| P22 | 133 | `\|\| : variantName` |
| P23 | 133 | `\|\| : variantName \|\| baseName` |
| P24 | 143 | `&& : newStatus !== 'DELIVERED'` |
| P25 | 143 | `if newStatus !== 'DELIVERED' && existingO` |
| P26 | 152 | `for…of outboundMovements` |
| P27 | 156 | `if lot` |
| P28 | 157 | `?? : lot.qtyOnHand` |
| P29 | 166 | `if outboundMovements.length > 0` |

## Grafo de flujo de control (nodos secuenciales fusionados; rombos = predicados)

```mermaid
flowchart TD
  n0(["INICIO"])
  n1(["FIN"])
  n2{"L68: && : newStatus === 'DELIVERED'"}
  n3["L68: eval: existingOrder.status !== 'DE"]
  n4(("•"))
  n5{"L68: if newStatus === 'DELIVERED' && existingO"}
  n6["L68: then const fallbackUnit = await tx.unit"]
  n8["L71: fin ciclo"]
  n9{"L71: for…of existingOrder.orderItems"}
  n10["L71: cuerpo ciclo const requestedQty = Number item.q"]
  n12{"L72: ?? : item.quantity"}
  n13["L72: eval: 0"]
  n14(("•"))
  n15{"L73: if requestedQty = 0"}
  n16["L73: then"]
  n17["L73: let remaining = requestedQty const lots = await tx.invent"]
  n20["L89: fin ciclo"]
  n21{"L89: for…of lots"}
  n22["L89: cuerpo ciclo"]
  n23{"L90: if remaining = 0"}
  n24["L90: then"]
  n25["L90: const available = Number lot.qtyOn"]
  n27{"L91: ?? : lot.qtyOnHand"}
  n28["L91: eval: 0"]
  n29(("•"))
  n30{"L92: if available = 0"}
  n31["L92: then"]
  n32["L92: const deduct = Math.min remaining, const nextQty = Number"]
  n37{"L103: ?? : lot.unitId"}
  n38["L104: eval: item.unitId"]
  n39(("•"))
  n40{"L103: ?? : lot.unitId ?? item.unitId"}
  n41["L105: eval: item.productVariant?.default"]
  n42{"L105: ?. item.productVariant?.defaultUn"}
  n43["L105: acceso definido"]
  n44(("•"))
  n45(("•"))
  n46{"L103: ?? : lot.unitId ?? item.unitId ??"}
  n47["L106: eval: fallbackUnit?.id"]
  n48{"L106: ?. fallbackUnit?.id"}
  n49["L106: acceso definido"]
  n50(("•"))
  n51(("•"))
  n52{"L108: if unitId"}
  n53["L108: then await tx.inventoryMovement.create"]
  n55["L108: remaining = Number remaining - de"]
  n57{"L126: if remaining 0"}
  n58["L126: then const deducted = Number requested const baseName ="]
  n61{"L128: ?. item.productVariant?.product"}
  n62["L128: acceso definido"]
  n63(("•"))
  n64{"L128: ?. item.productVariant?.product?."}
  n65["L128: acceso definido"]
  n66["L128: const variantName = item.productVa"]
  n68{"L129: ?. item.productVariant?.name"}
  n69["L129: acceso definido"]
  n70["L129: const label = baseName && variantN"]
  n72{"L131: && : baseName"}
  n73["L131: eval: variantName"]
  n74(("•"))
  n75{"L131: ?: baseName && variantName"}
  n76["L132: '$ baseName $ variantName"]
  n77["L133: variantName baseName '"]
  n78{"L133: : variantName"}
  n79["L133: eval: baseName"]
  n80(("•"))
  n81{"L133: : variantName baseName"}
  n82["L133: eval: 'Producto $ item.productVar"]
  n83(("•"))
  n84["L131: stockWarnings.push '$ label : se"]
  n86(("•"))
  n87(("•"))
  n88{"L143: && : newStatus !== 'DELIVERED'"}
  n89["L143: eval: existingOrder.status === 'DE"]
  n90(("•"))
  n91{"L143: if newStatus !== 'DELIVERED' && existingO"}
  n92["L143: then const outboundMovements = await tx"]
  n94["L152: fin ciclo"]
  n95{"L152: for…of outboundMovements"}
  n96["L152: cuerpo ciclo const lot = await tx.inventoryLot."]
  n98{"L156: if lot"}
  n99["L156: then const currentQty = Number lot.qtyO"]
  n101{"L157: ?? : lot.qtyOnHand"}
  n102["L157: eval: 0"]
  n103["L157: const restoredQty = Number curren await tx.inventoryLot.u"]
  n106(("•"))
  n107{"L166: if outboundMovements.length 0"}
  n108["L166: then await tx.inventoryMovement.deleteM"]
  n110(("•"))
  n111["L143: return tx.order.update where:"]
  n0 --> n2
  n2 -->|evalúa| n3
  n3 --> n4
  n2 -->|corto| n4
  n4 --> n5
  n5 -->|V| n6
  n6 --> n9
  n9 -->|V| n10
  n10 --> n12
  n12 -->|evalúa| n13
  n13 --> n14
  n12 -->|corto| n14
  n14 --> n15
  n15 -->|V| n16
  n15 -->|F| n17
  n17 --> n21
  n21 -->|V| n22
  n22 --> n23
  n23 -->|V| n24
  n23 -->|F| n25
  n25 --> n27
  n27 -->|evalúa| n28
  n28 --> n29
  n27 -->|corto| n29
  n29 --> n30
  n30 -->|V| n31
  n30 -->|F| n32
  n32 --> n37
  n37 -->|evalúa| n38
  n38 --> n39
  n37 -->|corto| n39
  n39 --> n40
  n40 -->|evalúa| n41
  n41 --> n42
  n42 -->|≠null| n43
  n43 --> n44
  n42 -->|null| n44
  n44 --> n45
  n40 -->|corto| n45
  n45 --> n46
  n46 -->|evalúa| n47
  n47 --> n48
  n48 -->|≠null| n49
  n49 --> n50
  n48 -->|null| n50
  n50 --> n51
  n46 -->|corto| n51
  n51 --> n52
  n52 -->|V| n53
  n53 --> n55
  n52 -->|F| n55
  n55 --> n21
  n31 --> n21
  n21 -->|F| n20
  n24 --> n20
  n20 --> n57
  n57 -->|V| n58
  n58 --> n61
  n61 -->|≠null| n62
  n62 --> n63
  n61 -->|null| n63
  n63 --> n64
  n64 -->|≠null| n65
  n65 --> n66
  n64 -->|null| n66
  n66 --> n68
  n68 -->|≠null| n69
  n69 --> n70
  n68 -->|null| n70
  n70 --> n72
  n72 -->|evalúa| n73
  n73 --> n74
  n72 -->|corto| n74
  n74 --> n75
  n75 -->|V| n76
  n75 -->|F| n77
  n77 --> n78
  n78 -->|evalúa| n79
  n79 --> n80
  n78 -->|corto| n80
  n80 --> n81
  n81 -->|evalúa| n82
  n82 --> n83
  n81 -->|corto| n83
  n76 --> n84
  n83 --> n84
  n84 --> n86
  n57 -->|F| n86
  n86 --> n9
  n16 --> n9
  n9 -->|F| n8
  n8 --> n87
  n5 -->|F| n87
  n87 --> n88
  n88 -->|evalúa| n89
  n89 --> n90
  n88 -->|corto| n90
  n90 --> n91
  n91 -->|V| n92
  n92 --> n95
  n95 -->|V| n96
  n96 --> n98
  n98 -->|V| n99
  n99 --> n101
  n101 -->|evalúa| n102
  n102 --> n103
  n101 -->|corto| n103
  n103 --> n106
  n98 -->|F| n106
  n106 --> n95
  n95 -->|F| n94
  n94 --> n107
  n107 -->|V| n108
  n108 --> n110
  n107 -->|F| n110
  n110 --> n111
  n91 -->|F| n111
  n111 --> n1
  classDef p fill:#fde68a,stroke:#b45309;
  class n2,n5,n9,n12,n15,n21,n23,n27,n30,n37,n40,n42,n46,n48,n52,n57,n61,n64,n68,n72,n75,n78,n81,n88,n91,n95,n98,n101,n107 p;
```
