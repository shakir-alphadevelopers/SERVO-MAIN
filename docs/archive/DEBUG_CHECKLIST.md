# Debugging - Kāpēc vēl rāda 10 kredītus?

## Ko es redzu bildē

**User Document** (`1BwKax13aCRJrXwQj386W3RwMN2`):
- `tier: "PRO"` ✅
- `creditsLimit: 10` ❌ (vajadzētu ignorēt)
- `status: "active"` ✅

## Problēma

User dokuments rāda 10, bet to nevajadzētu izmantot.
Workspace ir autoritāte!

## Pārbaudes

### 1. Vai workspace dokuments eksistē?

**Atver Firestore**:
https://console.firebase.google.com/project/gen-lang-client-0164773555/firestore/databases/-default-/data/~2Fusers~2F1BwKax13aCRJrXwQj386W3RwMN2

**Meklē laukus**:
- `defaultWorkspaceId` - kurš ir workspace ID?
- `activeWorkspaceId` - kurš ir aktīvais workspace?

### 2. Atver workspace dokumentu

Ja `defaultWorkspaceId` = `YfkXpF5qzHxeQZW56fMh`, tad:

**Atver**: `workspaces/YfkXpF5qzHxeQZW56fMh`

**Pārbaudi**:
- Vai ir `tier` lauks? (ne `plan`)
- Kāds ir `creditsLimit`? (vajag 50 PRO vai 500 ADVANCED)
- Kāds ir `creditsUsed`?

### 3. Iespējamie scenāriji

#### Scenārijs A: Workspace nav
- User dokumentam nav `defaultWorkspaceId`
- Tātad UI izmanto fallback uz user.creditsLimit = 10
- **Risinājums**: Manuāli piešķir workspace vai uzlogojes no jauna

#### Scenārijs B: Workspace ir, bet nav salabots
- Workspace vēl ir `plan: "PRO"` (nevis `tier`)
- Workspace rāda `creditsLimit: 50` (nevis atbilstoši tier)
- **Risinājums**: Salabo workspace (dzēs `plan`, pievieno `tier`, labo `creditsLimit`)

#### Scenārijs C: Workspace ir pareizs, bet UI cache
- Workspace ir pareizs
- Bet browserī ir vecais cache
- **Risinājums**: Hard refresh (Cmd+Shift+R) vai clear cache

## Kā pārbaudīt

1. Atver user dokumentu Firestore
2. Nokopē `defaultWorkspaceId` vērtību
3. Atver workspace ar to ID
4. Pārbaudi, vai workspace ir pareizs
5. Ja nav pareizs - salabo
6. Ja ir pareizs - refresh browser ar Cmd+Shift+R

## Ko vajag redzēt

**Workspace dokumentam jābūt**:
```
tier: "PRO"  // ne "plan"
creditsLimit: 50  // PRO tier
creditsUsed: 0
status: "active"
billingCycleEnd: <Timestamp>
ownerId: "1BwKax13aCRJrXwQj386W3RwMN2"
```

## Ja workspace nav

Tad backend neizveido workspace pareizi. Pārbaudi backend logs:
```
firebase functions:log --project gen-lang-client-0164773555
```

Meklē kļūdas ensureWorkspace funkcijā.
