# План добавления расширенной романтической линии (Adult Content)

## Обзор

Этот план описывает, как добавить **явную взрослую романтику** (18+) в Cosmic Bastion через текстовые описания, сохраняя при этом тон мрачной научной фантастики.

**Принципы:**

- Романтика остаётся **дополнением к сюжету**, но с явным контентом
- Тон — **откровенный, но литературный** (в духе визуальных новелл)
- Все сцены **опциональны** и управляются **двумя переключателями** при создании профиля
- Сохраняется **сюжетная мотивация** (выживание, страх потери, близость перед концом)
- **Взрослый рейтинг** (18+) с предупреждением

**Особенности:**

- Явные текстовые описания интимных сцен
- Расширенная ветка Дианы Корвин (в 2 раза больше событий)
- Два переключателя при создании профиля:
    1. **Разрешить романтические отношения** (базовая романтика)
    2. **Разрешить явный контент** (18+ сцены)

---

## Этап 1: Архитектура и подготовка

### 1.1. Расширить систему сцен

**Файл:** `src/domain/story/scenes.ts`

Добавить новый тип сцены для интимных моментов:

```typescript
export type SceneType = 'dialogue' | 'intimate'

const sceneSchema = v.pipe(
    v.strictObject({
        id: sceneId,
        type: v.optional(v.picklist(['dialogue', 'intimate']), 'dialogue'),
        // ... остальные поля
        // Для intimate сцен:
        fadeToBlack: v.optional(v.boolean(), false), // затемнение вместо явного описания
        aftermath: v.optional(v.array(text), []), // что происходит после
    }),
    // ...
)
```

### 1.2. Добавить новые условия

**Файл:** `src/domain/story/conditions.ts`

```typescript
export const storyConditionSchema = v.variant('kind', [
    // ... существующие условия

    // Новые для романтики:
    v.strictObject({
        kind: v.literal('intimateScene'),
        character: characterIdSchema,
        played: v.boolean(), // была ли уже интимная сцена
    }),

    v.strictObject({
        kind: v.literal('romanceStage'),
        character: characterIdSchema,
        atLeast: v.number(), // 0=флирт, 1=поцелуй, 2=близость
    }),
])
```

### 1.3. Расширить флаги персонажей

**Файл:** `src/domain/story/cast.ts`

Добавить новые флаги для отслеживания прогресса романтики:

```typescript
// Стадия романтики с персонажем (0=нет, 1=флирт, 2=поцелуй, 3=близость)
export function romanceStageFlag(id: string): string {
    return `romance_stage_${id}`
}

// Была ли интимная сцена
export function intimateSceneFlag(id: string): string {
    return `intimate_${id}`
}

// Специальные сцены (серенада, танец и т.д.)
export function specialSceneFlag(id: string, scene: string): string {
    return `${scene}_${id}`
}
```

### 1.4. Два переключателя при создании профиля

**Файл:** `src/application/ports/ProfileRepository.ts`

```typescript
export interface ProfileRecord {
    id: string
    name: string
    difficulty: DifficultyId
    createdAt: number
    // Базовая романтика (диалоги, поцелуи, отношения)
    romance: boolean
    // Явный контент 18+ (требует romance: true)
    adultContent: boolean
}
```

**Файл:** `src/ui/layouts/ProfilesModal.vue`

Добавить второй вопрос при регистрации:

```vue
<div class="profile-form__field">
  <label>Вы приемлете личные отношения на службе?</label>
  <select v-model="romance">
    <option :value="false">Нет. Только служба</option>
    <option :value="true">Да. Личные отношения допустимы</option>
  </select>
</div>

<div v-if="romance" class="profile-form__field">
  <label>Разрешить откровенный контент (18+)?</label>
  <select v-model="adultContent">
    <option :value="false">Нет. Только чувственные сцены</option>
    <option :value="true">Да. Явные описания интимных сцен</option>
  </select>
  <p class="profile-form__warning">
    ⚠️ ВНИМАНИЕ: Сцены содержат откровенные описания сексуального характера.
    Вы можете изменить этот выбор позже в настройках.
  </p>
</div>
```

**Файл:** `src/stores/settingsStore.ts`

```typescript
export interface Settings {
    // ... существующие
    crewScenes: boolean
    // Базовая романтика (синхронизирована с профилем)
    romance: boolean
    // Явный контент (только если romance: true)
    adultContent: boolean
}

export const DEFAULT_SETTINGS: Settings = {
    // ...
    crewScenes: true,
    romance: false, // по умолчанию выключено
    adultContent: false, // по умолчанию выключено
}
```

---

## Этап 2: Контент — сцены

### 2.1. Структура романтической арки

Для каждого романтического персонажа создать **3 стадии**:

#### Стадия 1: Флирт (affection 3-4)

- **Триггер:** после определённого уровня
- **Место:** нейтральное (кают-компания, коридор, палуба)
- **Содержание:** намёки, забота, уязвимость
- **Эффект:** +1 affection, флаг `romance_stage_<id> = 1`

#### Стадия 2: Поцелуй (affection 5-6)

- **Триггер:** high affection + сюжетный момент (перед опасной миссией)
- **Место:** уединённое (каюта, наблюдательная палуба, шлюз)
- **Содержание:** признание, первый поцелуй, обещание
- **Эффект:** +2 affection, флаг `romance_stage_<id> = 2`

#### Стадия 3: Близость (affection 7+)

- **Триггер:** очень высокий affection + критический момент (перед финалом)
- **Место:** личное (каюта персонажа)
- **Содержание:** чувственная сцена с **затемнением** (fade to black)
- **Эффект:** +3 affection, флаг `romance_stage_<id> = 3`, `intimate_<id> = 1`

### 2.2. Примеры сцен

#### Сцена 1: Флирт с Кирх (после level_2)

```json
{
    "id": "kirch_flirt",
    "type": "dialogue",
    "after": "level_2",
    "when": [
        { "kind": "affection", "character": "kirch", "atLeast": 3 },
        { "kind": "romanceStage", "character": "kirch", "atLeast": 0 }
    ],
    "speaker": "kirch",
    "place": "Кают-компания, поздняя вахта",
    "lines": [
        "Кирх сидит с чашкой кофе, глядя в пустоту. На столе — карта сектора, но она смотрит не на неё.",
        "«Ты всегда так молчишь на вахтах? — Она не отводит взгляда от окна. — Или со мной осторожно?»"
    ],
    "choices": [
        {
            "text": "«Я просто думаю»",
            "reply": "«Думать — это хорошо. — Она впервые смотрит на вас. — Только не забирай мысли себе. Делись».",
            "effects": [
                { "type": "relationship", "character": "kirch", "disposition": 1, "affection": 1 },
                { "type": "flag", "name": "romance_stage_kirch", "value": 1 }
            ]
        },
        {
            "text": "«А ты? Ты никогда не молчишь?»",
            "reply": "Она усмехается. «Я считаю. Мёртвых, живых, ошибки. Сейчас считаю тебя. Ты — не ошибка».",
            "effects": [
                { "type": "relationship", "character": "kirch", "disposition": 2, "affection": 1 },
                { "type": "flag", "name": "romance_stage_kirch", "value": 1 }
            ]
        }
    ]
}
```

#### Сцена 2: Поцелуй с Хейлом (перед level_5)

```json
{
    "id": "hale_kiss",
    "type": "dialogue",
    "before": "level_5",
    "when": [
        { "kind": "affection", "character": "hale", "atLeast": 5 },
        { "kind": "romanceStage", "character": "hale", "atLeast": 1 }
    ],
    "speaker": "hale",
    "place": "Наблюдательная палуба, перед штурмом реактора",
    "lines": [
        "Хейл стоит у панорамного окна, глядя на Тризну. Его силуэт напряжён.",
        "«Завтра, — говорит он, не оборачиваясь. — Завтра может не быть. Поэтому я говорю сейчас».",
        "Он поворачивается. В его глазах — усталость и что-то новое.",
        "«Я не верю в вечность. Но я верю в этот момент. И в тебя»."
    ],
    "choices": [
        {
            "text": "Поцеловать его",
            "romantic": true,
            "reply": "Он отвечает жадно, будто trying to memorize you. Потом отпускает.",
            "effects": [
                { "type": "relationship", "character": "hale", "disposition": 2, "affection": 2 },
                { "type": "flag", "name": "romance_stage_hale", "value": 2 }
            ]
        },
        {
            "text": "«Маркус, я не готов»",
            "reply": "Он кивает. «Я знаю. Поэтому и не просил. Но знай: я рад, что ты сказал правду».",
            "effects": [{ "type": "relationship", "character": "hale", "disposition": 1 }]
        }
    ]
}
```

#### Сцена 3: Близость с Сильвой (перед финалом)

```json
{
    "id": "silva_intimate",
    "type": "intimate",
    "before": "level_5",
    "when": [
        { "kind": "affection", "character": "silva", "atLeast": 7 },
        { "kind": "romanceStage", "character": "silva", "atLeast": 2 },
        { "kind": "intimateScene", "character": "silva", "played": false }
    ],
    "speaker": "silva",
    "place": "Каюта Миреи, перед финальной миссией",
    "lines": [
        "Мирея стоит посреди каюты, окружённая разобранными образцами Сонма. Она держит в руках колбу с пылящей массой.",
        "«Я изучала его три года. Его структуру, его поведение, его логику. — Она ставит колбу. — Но сегодня я думаю не о нём».",
        "Она подходит ближе. Её руки дрожат.",
        "«Если мы не вернёмся, я хочу знать, что ты знал. Что ты чувствовал. Что между нами было настоящим»."
    ],
    "choices": [
        {
            "text": "Притянуть её к себе",
            "romantic": true,
            "reply": "",
            "fadeToBlack": true,
            "aftermath": [
                "Потом — тишина. Она лежит у вас на плече, глядя в потолок.",
                "«Это было не научно, — говорит она тихо. — И это было лучше всего»."
            ],
            "effects": [
                { "type": "relationship", "character": "silva", "disposition": 3, "affection": 3 },
                { "type": "flag", "name": "romance_stage_silva", "value": 3 },
                { "type": "flag", "name": "intimate_silva", "value": 1 }
            ]
        },
        {
            "text": "«Мирея, мы можем не вернуться. Давай просто поговорим»",
            "reply": "Она кивает и садится рядом. Часами говорят о звёздах, о Сонме, о том, что было бы, если бы всё было иначе.",
            "effects": [
                { "type": "relationship", "character": "silva", "disposition": 2, "affection": 1 }
            ]
        }
    ]
}
```

### 2.3. Расширенная ветка Дианы Корвин (8 сцен вместо 3)

**Особенность:** У Дианы **в два раза больше событий**, чем у других персонажей. Её линия — самая длинная и глубокая.

#### Структура ветки Дианы:

1. **diana_first_meeting** (после level_1) — знакомство в ангаре
2. **diana_shuttle_story** (после level_2) — история о «Неусыпном»
3. **diana_flirt** (после level_3) — первый флирт
4. **diana_dirty_diana** (после level_6) — **серенада "Dirty Diana"** ⭐
5. **diana_dance** (после level_8) — танец в ангаре
6. **diana_kiss** (перед level_9) — первый поцелуй
7. **diana_intimate** (перед level_12) — явная интимная сцена (18+)
8. **diana_final** (перед level_5) — прощание/обещание перед финалом

**Всего:** 8 сцен (у остальных персонажей по 3)

#### Сцена 4: Серенада Диане "Dirty Diana" (ключевая сцена)

```json
{
  "id": "diana_dirty_diana",
  "type": "dialogue",
  "after": "level_6",
  "when": [
    { "kind": "affection", "character": "diana", "atLeast": 4 },
    { "kind": "romanceStage", "character": "diana", "atLeast": 1 },
    { "flag": "diana_hangar_access", "atLeast": 1 }
  ],
  "speaker": "diana",
  "place": "Ангар H-2, ночная вахта",
  "lines": [
    "Ангар пуст. Только дежурные лампы отбрасывают синие тени на корпуса шаттлов.",
    "Диана сидит на крыле челнока «Буря», болтая ногами. В руке — старый планшет с треснувшим экраном.",
    "«Слышал когда-нибудь, что здесь было раньше? — Она кивает на шаттл. — «Неусыпный». Их корабль. Пропал 93 года назад».",
    "Она смеётся, но глаза серьёзные.",
    "«Знаешь, что самое смешное? Мы все здесь застряли. А она — пилот. Вся жизнь — небо. И вот — ангар. Пыль. Мёртвые машины».",
    "Она смотрит на тебя.",
    "«Но с тобой... с тобой даже в ангаре можно почувствовать, что ты летишь. Если закроешь глаза»."
  ],
  "choices": [
    {
      "text": "«Диана, может, я спою тебе что-нибудь?»",
      "romantic": true,
      "reply": "Она raises eyebrow. «Ты? Поёшь? Это должно что-то очень плохое, чтобы ты решил рискнуть репутацией».",
      "subChoice": {
        "text": "Начать петь «Dirty Diana» Майкла Джексона",
        "explicit": false,
        "reply": [
          "Ты начинаешь нараспев, фальцетом, но с чувством:",
          "*«Dirty Diana, don't you do me right / Dirty Diana, don't you treat me cold...*»",
          "Диана сначала смотрит удивлённо. Потом её губы дрогают. Потом она смеётся — тихо, счастливо.",
          "«Ты — идиот, — шепчет она. — Это же... это же про Дайану. Ту, что...»",
          "«Да, — говоришь ты. — Про Дайану. Но я пою это для тебя. Для моей Дайаны».",
          "Она встаёт с крыла шаттла. Подходит ближе. Её руки на твоей груди.",
          "«Знаешь, что в этой песне правильно? — Её дыхание у твоего лица. — «I don't want to be your friend». Потому что дружба — это не то, что между нами».",
          "Она целует тебя. Жадно, с вкусом кофейной гущи и металла ангара.",
          "«Ещё раз спой, — шепчет она. — Но теперь — не голосом»."
        ],
        "effects": [
          { "type": "relationship", "character": "diana", "disposition": 3, "affection": 2 },
          { "type": "flag", "name": "diana_serena", "value": 1 }
        ]
      }
    },
    {
      "text": "«Ты летишь со мной. Даже если корабль мёртв»",
      "reply": "Она смотрит на тебя долго. Потом берёт твою руку и прикладывает к себе на грудь.",
      "«Чувствуешь? — Её heartbeat быстрое. — Это не от страха. Это от того, что ты рядом. Это и есть полёт».",
      "effects": [
        { "type": "relationship", "character": "diana", "disposition": 2, "affection": 1 }
      ]
    }
  ]
}
```

#### Сцена 7: Явная интимная сцена с Дианой (18+)

```json
{
  "id": "diana_intimate",
  "type": "intimate",
  "before": "level_12",
  "when": [
    { "kind": "affection", "character": "diana", "atLeast": 7 },
    { "kind": "romanceStage", "character": "diana", "atLeast": 2 },
    { "kind": "intimateScene", "character": "diana", "played": false },
    { "flag": "diana_serena", "atLeast": 1 }
  ],
  "speaker": "diana",
  "place": "Каюта Дианы, перед финальной миссией",
  "lines": [
    "Каюта Дианы — единственное место на корабле, где есть вид на звёзды. Иллюминатор закрывает треть стены.",
    "Она стоит в одном нижнем белье, глядя на Тризну. Её тело — пилота: подтянутое, сильное, с шрамами на плечах.",
    "«Я думала о полёте, — говорит она, не оборачиваясь. — О том, как это — когда земля уходит из-под ног».",
    "Она поворачивается. Её глаза влажные.",
    "«Но сейчас я хочу не полёт. Я хочу тебя. Сейчас. Пока мы оба живы»."
  ],
  "choices": [
    {
      "text": "Взять её и бросить на кровать",
      "romantic": true,
      "adult": true,
      "requiresAdultContent": true,
      "explicit": [
        "Ты подхватываешь её на руки. Она смеётся — коротко, счастливо — и обвивает руками твою шею.",
        "Кровать скрипит под весом. Её тело — горячее, упругое, живое. Ты снимаешь с себя форму, жадную до прикосновений.",
        "Её руки находят твою спину, тянут ближе. «Быстрее», — шепчет она. «Пожалуйста, быстрее».",
        "Ты входишь в неё — резко, глубоко. Она вскрикивает, ногти вгрызаются в твои плечи.",
        "Она встречает каждое движение. Ангар гудит за стеной, но вы не слышите — только дыхание, только пульс.",
        "«Диана, — хрипишь ты. — Диана...»",
        "«Не называй меня так, — шепчет она. — Не сейчас. Сейчас я — твоя. Только твоя».",
        "Пик. Судорога. Её тело сжимается, потом отпускает. Она падает на грудь, покрытая потом.",
        "«Знаешь, — говорит она в тишине, — я всегда думала, что полёт — это свобода. Но сейчас... сейчас я свободна с тобой»."
      ],
      "aftermath": [
        "Вы лежите в тишине. Её голова на твоей груди. За иллюминатором вращается Тризна.",
        "«Если мы не вернёмся, — говорит она тихо, — я хочу, чтобы ты знал. Я была счастлива. Последний раз — с тобой».",
        "Ты целуешь её в макушку. Пахнет потом, кофейной гущей и чем-то ещё — чем-то, что ты захочешь запомнить."
      ],
      "effects": [
        { "type": "relationship", "character": "diana", "disposition": 3, "affection": 3 },
        { "type": "flag", "name": "romance_stage_diana", "value": 3 },
        { "type": "flag", "name": "intimate_diana", "value": 1 }
      ]
    },
    {
      "text": "«Диана, давай просто поговорим. Сегодня — просто поговорим»",
      "reply": "Она кивает. Садится рядом. Вы говорите о полётах, о «Неусыпном», о том, что было бы, если бы Тризна была не планетой, а домом.",
      "«Знаешь, — говорит она в конце, — я рада, что мы поговорили. А не...»",
      "«А не что?»",
      "«Не торопились. Иногда слова — это тоже полёт».",
      "effects": [
        { "type": "relationship", "character": "diana", "disposition": 2, "affection": 1 }
      ]
    }
  ]
}
```

**Примечание:** Сцена `diana_intimate` требует `adultContent: true` в настройках. Если выключено, показывается альтернативная версия сценария (разговор).

#### Сцена 4: Серенада Диане "Dirty Diana" (ключевая сцена)

```json
{
  "id": "diana_dirty_diana",
  "type": "dialogue",
  "after": "level_6",
  "when": [
    { "kind": "affection", "character": "diana", "atLeast": 4 },
    { "kind": "romanceStage", "character": "diana", "atLeast": 1 },
    { "flag": "diana_hangar_access", "atLeast": 1 }
  ],
  "speaker": "diana",
  "place": "Ангар H-2, ночная вахта",
  "lines": [
    "Ангар пуст. Только дежурные лампы отбрасывают синие тени на корпуса шаттлов.",
    "Диана сидит на крыле челнока «Буря», болтая ногами. В руке — старый планшет с треснувшим экраном.",
    "«Слышал когда-нибудь, что здесь было раньше? — Она кивает на шаттл. — «Неусыпный». Их корабль. Пропал 93 года назад».",
    "Она смеётся, но глаза серьёзные.",
    "«Знаешь, что самое смешное? Мы все здесь застряли. А она — пилот. Вся жизнь — небо. И вот — ангар. Пыль. Мёртвые машины».",
    "Она смотрит на тебя.",
    "«Но с тобой... с тобой даже в ангаре можно почувствовать, что ты летишь. Если закроешь глаза»."
  ],
  "choices": [
    {
      "text": "«Диана, может, я спою тебе что-нибудь?»",
      "romantic": true,
      "reply": "Она raises eyebrow. «Ты? Поёшь? Это должно что-то очень плохое, чтобы ты решил рискнуть репутацией».",
      "subChoice": {
        "text": "Начать петь «Dirty Diana» Майкла Джексона",
        "explicit": false,
        "reply": [
          "Ты начинаешь нараспев, фальцетом, но с чувством:",
          "*«Dirty Diana, don't you do me right / Dirty Diana, don't you treat me cold...*»",
          "Диана сначала смотрит удивлённо. Потом её губы дрогают. Потом она смеётся — тихо, счастливо.",
          "«Ты — идиот, — шепчет она. — Это же... это же про Дайану. Ту, что...»",
          "«Да, — говоришь ты. — Про Дайану. Но я пою это для тебя. Для моей Дайаны».",
          "Она встаёт с крыла шаттла. Подходит ближе. Её руки на твоей груди.",
          "«Знаешь, что в этой песне правильно? — Её дыхание у твоего лица. — «I don't want to be your friend». Потому что дружба — это не то, что между нами».",
          "Она целует тебя. Жадно, с вкусом кофейной гущи и металла ангара.",
          "«Ещё раз спой, — шепчет она. — Но теперь — не голосом»."
        ],
        "effects": [
          { "type": "relationship", "character": "diana", "disposition": 3, "affection": 2 },
          { "type": "flag", "name": "diana_serena", "value": 1 }
        ]
      }
    },
    {
      "text": "«Ты летишь со мной. Даже если корабль мёртв»",
      "reply": "Она смотрит на тебя долго. Потом берёт твою руку и прикладывает к себе на грудь.",
      "«Чувствуешь? — Её heartbeat быстрое. — Это не от страха. Это от того, что ты рядом. Это и есть полёт».",
      "effects": [
        { "type": "relationship", "character": "diana", "disposition": 2, "affection": 1 }
      ]
    }
  ]
}
```

#### Сцена 7: Явная интимная сцена с Дианой (18+)

```json
{
  "id": "diana_intimate",
  "type": "intimate",
  "before": "level_12",
  "when": [
    { "kind": "affection", "character": "diana", "atLeast": 7 },
    { "kind": "romanceStage", "character": "diana", "atLeast": 2 },
    { "kind": "intimateScene", "character": "diana", "played": false },
    { "flag": "diana_serena", "atLeast": 1 }
  ],
  "speaker": "diana",
  "place": "Каюта Дианы, перед финальной миссией",
  "lines": [
    "Каюта Дианы — единственное место на корабле, где есть вид на звёзды. Иллюминатор закрывает треть стены.",
    "Она стоит в одном нижнем белье, глядя на Тризну. Её тело — пилота: подтянутое, сильное, с шрамами на плечах.",
    "«Я думала о полёте, — говорит она, не оборачиваясь. — О том, как это — когда земля уходит из-под ног».",
    "Она поворачивается. Её глаза влажные.",
    "«Но сейчас я хочу не полёт. Я хочу тебя. Сейчас. Пока мы оба живы»."
  ],
  "choices": [
    {
      "text": "Взять её и бросить на кровать",
      "romantic": true,
      "adult": true,
      "requiresAdultContent": true,
      "explicit": [
        "Ты подхватываешь её на руки. Она смеётся — коротко, счастливо — и обвивает руками твою шею.",
        "Кровать скрипит под весом. Её тело — горячее, упругое, живое. Ты снимаешь с себя форму, жадную до прикосновений.",
        "Её руки находят твою спину, тянут ближе. «Быстрее», — шепчет она. «Пожалуйста, быстрее».",
        "Ты входишь в неё — резко, глубоко. Она вскрикивает, ногти вгрызаются в твои плечи.",
        "Она встречает каждое движение. Ангар гудит за стеной, но вы не слышите — только дыхание, только心跳.",
        "«Диана, — хрипишь ты. — Диана...»",
        "«Не называй меня так, — шепчет она. — Не сейчас. Сейчас я — твоя. Только твоя».",
        "Пик. Судорога. Её тело сжимается, потом отпускает. Она падает на грудь, покрытая потом.",
        "«Знаешь, — говорит она в тишине, — я всегда думала, что полёт — это свобода. Но сейчас... сейчас я свободна с тобой»."
      ],
      "aftermath": [
        "Вы лежите в тишине. Её голова на твоей груди. За иллюминатором вращается Тризна.",
        "«Если мы не вернёмся, — говорит она тихо, — я хочу, чтобы ты знал. Я была счастлива. Последний раз — с тобой».",
        "Ты целуешь её в макушку. Пахнет потом, кофейной гущей и чем-то ещё — чем-то, что ты захочешь запомнить."
      ],
      "effects": [
        { "type": "relationship", "character": "diana", "disposition": 3, "affection": 3 },
        { "type": "flag", "name": "romance_stage_diana", "value": 3 },
        { "type": "flag", "name": "intimate_diana", "value": 1 }
      ]
    },
    {
      "text": "«Диана, давай просто поговорим. Сегодня — просто поговорим»",
      "reply": "Она кивает. Садится рядом. Вы говорите о полётах, о «Неусыпном», о том, что было бы, если бы Тризна была не планетой, а домом.",
      "«Знаешь, — говорит она в конце, — я рада, что мы поговорили. А не...»",
      "«А не что?»",
      "«Не торопились. Иногда слова — это тоже полёт».",
      "effects": [
        { "type": "relationship", "character": "diana", "disposition": 2, "affection": 1 }
      ]
    }
  ]
}
```

---

## Этап 3: UI и отрисовка

### 3.1. Компонент для интимных сцен

**Файл:** `src/ui/components/IntimateScene.vue` (новый)

```vue
<script setup lang="ts">
    const props = defineProps<{
        scene: IntimateScene
    }>()

    const emit = defineEmits<{
        choice: [index: number]
    }>()

    const showAftermath = ref(false)

    function choose(index: number) {
        const choice = props.scene.choices[index]
        if (choice?.fadeToBlack) {
            // Затемнение на 2 секунды
            setTimeout(() => {
                showAftermath.value = true
            }, 2000)
        }
    }
</script>

<template>
    <div class="intimate-scene">
        <div class="intimate-scene__lines">
            <p v-for="line in scene.lines" :key="line">{{ line }}</p>
        </div>

        <div v-if="!showAftermath" class="intimate-scene__choices">
            <button
                v-for="(choice, index) in scene.choices"
                :key="index"
                :class="{ 'intimate-scene__choice--romantic': choice.romantic }"
                @click="choose(index)"
            >
                {{ choice.text }}
            </button>
        </div>

        <div v-else class="intimate-scene__aftermath">
            <p v-for="line in scene.aftermath" :key="line">{{ line }}</p>
            <button @click="emit('choice', 0)">Продолжить</button>
        </div>

        <!-- Затемнение -->
        <div v-if="fading" class="intimate-scene__fade" />
    </div>
</template>

<style scoped lang="scss">
    .intimate-scene {
        &__fade {
            position: fixed;
            inset: 0;
            background: black;
            opacity: 0;
            animation: fade 2s ease-in-out;
            pointer-events: none;
        }

        &__choice--romantic {
            border-color: $color-romance;
            color: $color-romance;
        }
    }

    @keyframes fade {
        0% {
            opacity: 0;
        }
        50% {
            opacity: 1;
        }
        100% {
            opacity: 0;
        }
    }
</style>
```

### 3.2. Интеграция в CrewScenes

**Файл:** `src/ui/layouts/CrewScenes.vue`

```vue
<script setup lang="ts">
    import IntimateScene from '@/ui/components/IntimateScene.vue'

    const props = defineProps<{
        scene: Scene | IntimateScene
    }>()

    const isIntimate = computed(() => 'type' in props.scene && props.scene.type === 'intimate')
</script>

<template>
    <div class="crew-scenes">
        <IntimateScene v-if="isIntimate" :scene="scene" @choice="onChoice" />
        <DialogueScene v-else :scene="scene" @choice="onChoice" />
    </div>
</template>
```

### 3.3. Настройки и фильтрация контента

**Файл:** `src/stores/settingsStore.ts`

Добавить настройку для интимных сцен:

```typescript
export interface Settings {
    // ... существующие
    crewScenes: boolean
    romance: boolean // базовая романтика (синхронизирована с профилем)
    adultContent: boolean // явный контент 18+ (только если romance: true)
}

export const DEFAULT_SETTINGS: Settings = {
    // ...
    crewScenes: true,
    romance: false, // по умолчанию выключено
    adultContent: false, // по умолчанию выключено
}
```

**Файл:** `src/ui/layouts/SettingsModal.vue`

Добавить переключатели:

```vue
<OptionGroup
    v-model="settings.romance"
    label="Романтические отношения"
    :options="[
        { value: false, label: 'Выключены' },
        { value: true, label: 'Включены' },
    ]"
/>

<OptionGroup
    v-if="settings.romance"
    v-model="settings.adultContent"
    label="Явный контент (18+)"
    :options="[
        { value: false, label: 'Выключен (только чувственные сцены)' },
        { value: true, label: 'Включен (явные описания)' },
    ]"
/>

<p v-if="settings.adultContent" class="settings__warning">
  ⚠️ ВНИМАНИЕ: Включены откровенные описания сексуального характера.
</p>
```

### 3.4. Фильтрация сцен по настройкам

**Файл:** `src/stores/campaignStore.ts`

```typescript
function filterScenes(scenes: Scene[]): Scene[] {
    const settings = settingsStore.settings

    return scenes.filter((scene) => {
        // Базовые сцены всегда доступны
        if (!scene.romantic && !scene.adult) return true

        // Романические сцены требуют romance: true
        if (scene.romantic && !settings.romance) return false

        // Явные сцены требуют adultContent: true
        if (scene.adult && !settings.adultContent) return false

        return true
    })
}
```

**Файл:** `src/domain/story/scenes.ts`

Добавить проверку в схему:

```typescript
const sceneSchema = v.pipe(
    v.strictObject({
        // ... существующие поля
        romantic: v.optional(v.boolean(), false),
        adult: v.optional(v.boolean(), false), // явный контент
        explicit: v.optional(v.array(text), []), // явные описания
    }),
    v.check((scene) => {
        // Если adult: true, то romantic: true обязателен
        if (scene.adult && !scene.romantic) return false
        // Если explicit есть, то adult: true обязателен
        if (scene.explicit?.length && !scene.adult) return false
        return true
    }, 'Adult scenes require romantic: true, explicit requires adult: true'),
)
```

---

## Этап 4: Валидация и тестирование

### 4.1. Схема валидации

**Файл:** `src/domain/story/scenes.ts`

Добавить проверку:

```typescript
;(v.check((scene) => {
    if (scene.type !== 'intimate') return true
    // Интимная сцена должна иметь fadeToBlack или aftermath
    return scene.fadeToBlack || scene.aftermath?.length > 0
}, 'Intimate scene must have fadeToBlack or aftermath'),
    v.check((scene) => {
        if (scene.type !== 'intimate') return true
        // Все романтические выборы должны быть помечены
        return scene.choices.filter((c) => c.romantic).every((c) => c.fadeToBlack || c.aftermath)
    }, 'Romantic choices must have fadeToBlack or aftermath'))
```

### 4.2. Тесты

**Файл:** `src/domain/__tests__/romance.spec.ts` (новый)

```typescript
describe('intimate scenes', () => {
    it('requires high affection for intimate scenes', () => {
        const flags = { aff_kirch: 6 }
        const scenes = scenesBeforeMission('level_5', progress(flags))
        expect(scenes.find((s) => s.id === 'kirch_intimate')).toBeUndefined()
    })

    it('plays intimate scene only once', () => {
        const flags = { aff_kirch: 8, intimate_kirch: 1 }
        const scenes = scenesBeforeMission('level_5', progress(flags))
        expect(scenes.find((s) => s.id === 'kirch_intimate')).toBeUndefined()
    })

    it('hides intimate scenes when setting is off', () => {
        const flags = { aff_kirch: 8 }
        const scenes = scenesBeforeMission('level_5', progress(flags), { intimateScenes: false })
        expect(scenes.find((s) => s.id === 'kirch_intimate')).toBeUndefined()
    })
})
```

---

## Этап 5: Документация и тон

### 5.1. Обновить LORE.md

**Файл:** `docs/LORE.md`

Добавить раздел **6b. Intimacy and consent**:

```markdown
## 6b. Intimacy and consent

Romantic relationships in Cosmic Bastion are **optional** and **consent-driven**:

- **Consent at registration.** The officer registration terminal asks about personal relationships. Without consent, no romantic scenes appear.
- **Progressive stages.** Romance unfolds in three stages: flirtation (affection 3-4), intimacy (5-6), and closeness (7+). Each stage requires explicit consent through dialogue choices.
- **Fade to black.** Intimate scenes use narrative ellipsis: the scene fades to black and resumes with aftermath. No explicit descriptions.
- **Character motivation.** Romance is rooted in the setting: fear of death, hope for meaning, the desire to connect before the end. It is not separate from the story.
- **Player agency.** Every intimate choice can be declined. Declining does not penalize reputation; it deepens the relationship through honest communication.
```

### 5.2. Тон и стиль

**Принципы написания сцен:**

1. **Чувственность через детали:**
    - ❌ «Они занялись сексом»
    - ✅ «Его руки дрожали, касаясь её щеки. Она подалась навстречу»

2. **Эмоции важнее действий:**
    - ❌*physическое описание*
    - ✅ «В этом моменте не было страха. Только она, он и тишина»

3. **Метафоры из сеттинга:**
    - «Тяжесть» — как физическая, так и эмоциональная
    - «Сонм» — как метафора поглощения и слияния
    - «Обет» — как обещание верности

4. **Согласие в диалоге:**
    - Персонаж всегда спрашивает или даёт выбрать
    - Отказ не наказывается, а углубляет отношения

---

## Этап 6: Реализация

### 6.1. Порядок работ

1. **Неделя 1: Архитектура**
    - Расширить схемы (scenes.ts, conditions.ts, cast.ts)
    - Добавить новые флаги
    - Написать тесты

2. **Неделя 2: Контент**
    - Написать 12 новых сцен (4 персонажа × 3 стадии)
    - Интегрировать в существующие уровни
    - Проверить баланс affection

3. **Неделя 3: UI**
    - Создать компонент IntimateScene.vue
    - Интегрировать в CrewScenes.vue
    - Добавить настройку в SettingsModal

4. **Неделя 4: Полировка**
    - Тестирование всех путей
    - Проверка валидации
    - Документация (LORE.md, README)

### 6.2. Файлы для изменения

**Domain:**

- `src/domain/story/scenes.ts` — новая схема сцен
- `src/domain/story/conditions.ts` — новые условия
- `src/domain/story/cast.ts` — новые флаги

**Content:**

- `src/content/scenes.json` — 12 новых сцен
- `src/content/levels/level_*.json` — триггеры для сцен

**UI:**

- `src/ui/components/IntimateScene.vue` — новый компонент
- `src/ui/layouts/CrewScenes.vue` — интеграция
- `src/ui/layouts/SettingsModal.vue` — настройка

**Stores:**

- `src/stores/settingsStore.ts` — новая настройка
- `src/stores/campaignStore.ts` — логика фильтрации сцен

**Tests:**

- `src/domain/__tests__/romance.spec.ts` — новые тесты
- `src/application/__tests__/relationships.spec.ts` — обновить

**Docs:**

- `docs/LORE.md` — раздел об интимности
- `docs/romance-expansion-plan.md` — этот план

---

## Этап 7: Баланс и геймплей

### 7.1. Баланс affection

**Текущая система:**

- `romanceAt = 5` — порог для партнёра
- Максимум `affection = 10`

**Новая система:**

- **Стадия 1 (флирт):** affection 3-4 → +1 affection
- **Стадия 2 (поцелуй):** affection 5-6 → +2 affection
- **Стадия 3 (близость):** affection 7+ → +3 affection

**Итого:** можно достичь affection 10 за 3 стадии + другие сцены

### 7.2. Триггеры сцен

**Стадия 1 (флирт):**

- После уровня 2-3 (ранняя игра)
- Требует affection ≥ 3
- Не блокирует другие линии

**Стадия 2 (поцелуй):**

- Перед уровнем 5-6 (середина игры)
- Требует affection ≥ 5 и stage ≥ 1
- Сюжетный момент (перед опасной миссией)

**Стадия 3 (близость):**

- Перед уровнем 5 (финал)
- Требует affection ≥ 7 и stage ≥ 2
- Критический момент (перед последним штурмом)

### 7.3. Влияние на концовки

**Партнёр с высокой близостью:**

- Получает особый эпилог
- Влияет на текст концовки
- Не меняет саму концовку (чтобы не ломать сюжет)

**Пример:**

```json
{
    "endings": ["ascent", "iron", "golden"],
    "when": [
        { "kind": "romance", "character": "kirch" },
        { "kind": "intimateScene", "character": "kirch", "played": true }
    ],
    "text": "Ода Кирх и вы проводите первые дни на новой базе вместе. Она всё ещё считает мёртвых, но теперь считает и живых — и вас среди них."
}
```

---

## Этап 8: Этика, возрастная маркировка и доступность

### 8.1. Возрастной рейтинг

**Текущий:** T (Teen) — для подростков 13+

**С явным контентом:** **M (Mature) / 18+** — только для взрослых

**Изменения:**

- Обновить рейтинг в `package.json`, `README.md`
- Добавить предупреждение при первом запуске с `adultContent: true`
- Указать в документации, что сцены можно отключить

### 8.2. Предупреждения

**При создании профиля (если выбран `adultContent: true`):**

```vue
<div class="profile-form__warning">
  <h3>⚠️ ПРЕДУПРЕЖДЕНИЕ О КОНТЕНТЕ</h3>
  <p>Вы включили <strong>явный контент (18+)</strong>.</p>
  <p>Игра будет содержать:</p>
  <ul>
    <li>Откровенные описания сексуального характера</li>
    <li>Сцены интимной близости</li>
    <li>Тексты для взрослых</li>
  </ul>
  <p>Вы подтверждаете, что:</p>
  <ul>
    <li>Вам исполнилось 18 лет</li>
    <li>Вашему законодательству разрешён такой контент</li>
    <li>Вы понимаете, что можете изменить этот выбор в настройках</li>
  </ul>
  <label>
    <input type="checkbox" v-model="confirmed">
    Я подтверждаю, что мне есть 18 лет, и я согласен(на) с этим контентом
  </label>
</div>
```

**При первом входе в интимную сцену:**

```vue
<div class="scene-warning">
  <p>⚠️ Эта сцена содержит откровенное описание сексуального характера (18+).</p>
  <p>Вы можете:</p>
  <ul>
    <li>Продолжить (контент уже включён в настройках)</li>
    <li>Пропустить сцену (вы вернётесь к обычному диалогу)</li>
    <li>Отключить явный контент в настройках</li>
  </ul>
  <button @click="continue">Продолжить</button>
  <button @click="skip">Пропустить</button>
  <button @click="disable">Отключить явный контент</button>
</div>
```

### 8.3. Согласие

- **Явное согласие** при создании профиля (чекбокс)
- **Явное согласие** в диалогах (персонаж спрашивает)
- **Возможность отказаться** без penalties
- **Возможность выключить** в настройках в любой момент
- **Возможность пропустить** сцену без потери прогресса

### 8.4. Инклюзивность

- Романтика доступна для всех персонажей независимо от пола
- Игрок выбирает пол персонажа при создании профиля (если добавите)
- Нет гендерных стереотипов в сценах
- Все персонажи имеют равные права на отказ и инициативу

---

## Итоговая структура

### Новые файлы:

- `src/ui/components/IntimateScene.vue`
- `src/domain/__tests__/romance.spec.ts`
- `docs/romance-expansion-plan.md`

### Изменённые файлы:

- `src/domain/story/scenes.ts`
- `src/domain/story/conditions.ts`
- `src/domain/story/cast.ts`
- `src/content/scenes.json`
- `src/ui/layouts/CrewScenes.vue`
- `src/ui/layouts/SettingsModal.vue`
- `src/stores/settingsStore.ts`
- `docs/LORE.md`

### Новые сцены (12):

- 3 стадии × 4 романтических персонажа

### Новые настройки:

- `intimateScenes: boolean` (по умолчанию `true`)

---

## Риски и митигация

### Риск 1: Несогласованность с тоном игры

**Митигация:** использовать fade to black, фокус на эмоциях, метафоры из сеттинга

### Риск 2: Слом баланса affection

**Митигация:** тестировать все пути, убедиться что можно достичь romanceAt без читов

### Риск 3: Технические проблемы с валидацией

**Митигация:** написать тесты до реализации, использовать существующую систему Valibot

### Риск 4: Нежелание части игроков

**Митигация:** опциональность, настройка в меню, возможность пропустить

---

## Критерии успеха

- ✅ Все сцены проходят валидацию
- ✅ Можно достичь каждой стадии без читов
- ✅ Интимные сцены отключаются в настройках
- ✅ Тон соответствует остальной игре
- ✅ Нет явного контента (fade to black)
- ✅ Тесты покрывают все пути
- ✅ Документация обновлена

---

## Время реализации

**Оценка:** 4 недели (1 человек)

- Неделя 1: Архитектура и схемы
- Неделя 2: Контент (сцены)
- Неделя 3: UI и интеграция
- Неделя 4: Тестирование и полировка

**Приоритет:** Средний (не блокирует основной контент, но расширяет replayability)
