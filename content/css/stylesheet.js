/* ==================================================================
   content/css/stylesheet.js – таблица стилей проекта по шагам.

   Шаг подставляет запасную таблицу стилей, когда студент открыл его
   с пустой или сломанной таблицей: правильный вариант должен
   опираться на результат предыдущих шагов. Чтобы этот результат не
   копировался в каждый файл шага, он собран здесь.

   STEP13_CSS(title, sels) – таблица стилей на конец модуля
   «CSS: оформление»: сброс, токены цвета, шрифта, кегля,
   интерлиньяжа, интервалов и оформления, тёмная тема, полоса
   набора, вертикальный ритм потока, доступное скрытие, строка
   меню, заметка на поле, скругления и тени.

   Шаги блока «Раскладка» дописывают к ней свои правила: css-14
   экспортирует FLEX_RULES, css-15 – WRAP_RULES и так далее, и
   каждый следующий шаг собирает запасной вариант из предыдущих.

   sels – селекторы, взятые из разметки студента:
     listSel, itemSel, linkSel – строка меню;
     rootSel                   – раздел, образующий контекст
                                 форматирования блока.
   ================================================================== */

/* Селекторы разметки студента с запасными значениями */
export function pageSels(c) {
  return {
    listSel: c.html.q('.menu__list') ? '.menu__list' : 'header nav ul',
    itemSel: c.html.q('.menu__item') ? '.menu__item' : 'header nav li',
    linkSel: c.html.q('.menu__link') ? '.menu__link' : 'header nav a',
    rootSel: c.html.q('main section') ? 'main section' : 'main'
  };
}

/* Склеить таблицу стилей из блоков: между блоками пустая строка.
   Шаг дописывает свои правила к результату предыдущих шагов. */
export const stackCss = (...parts) =>
  `${parts.map(p => String(p ?? '').replace(/\s*$/, '')).filter(Boolean).join('\n\n')}\n`;

export function STEP13_CSS(title, sels) {
  return `/* ${title} – основная таблица стилей */

@layer reset, base, components;

/* Шрифты проекта: одно правило на начертание и подмножество. */

@font-face {
  font-family: "PT Sans";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(fonts/pt-sans-cyrillic-400-normal.woff2) format("woff2");
  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;
}

@font-face {
  font-family: "PT Sans";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(fonts/pt-sans-latin-400-normal.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2212, U+FEFF, U+FFFD;
}

@font-face {
  font-family: "PT Sans";
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url(fonts/pt-sans-cyrillic-700-normal.woff2) format("woff2");
  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;
}

@font-face {
  font-family: "PT Sans";
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url(fonts/pt-sans-latin-700-normal.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2212, U+FEFF, U+FFFD;
}

@font-face {
  font-family: "Oswald";
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url(fonts/oswald-cyrillic-700-normal.woff2) format("woff2");
  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;
}

@font-face {
  font-family: "Oswald";
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url(fonts/oswald-latin-700-normal.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2212, U+FEFF, U+FFFD;
}

@layer reset {
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  body {
    margin: 0;
  }

  :where(h1, h2, h3, h4, p, ul, ol, figure, blockquote) {
    margin-block: 0;
  }

  :where(img, video, iframe) {
    display: block;
    max-inline-size: 100%;
  }

  :where(input, button, textarea, select) {
    font: inherit;
  }
}

@layer base {
  :root {
    color-scheme: light dark;

    --color-bg: #FBFBFD;
    --color-text: #14161E;
    --color-accent: #1A40E7;
    --color-surface: #E7EAFD;
    --color-note: #8A1C1C;
    --color-footer-bg: #14161E;
    --color-footer-text: #F3F5FE;

    /* Шрифтовые стеки проекта: роль, а не название шрифта */
    --font-base: "PT Sans", Arial, sans-serif;
    --font-display: "Oswald", "PT Sans", Arial, sans-serif;

    /* Шкала кеглей: базовый размер и ступени с коэффициентом 1,25 */
    --text-base: 1rem;
    --text-md: calc(var(--text-base) * 1.25);
    --text-lg: calc(var(--text-md) * 1.25);
    --text-xl: calc(var(--text-lg) * 1.25);

    /* Интерлиньяж числом без единицы: потомки считают его от своего кегля */
    --leading-text: 1.55;
    --leading-tight: 1.15;

    /* Мера строки: столько знаков в строке читается без усилий */
    --measure: 68ch;

    /* Шкала интервалов: один набор расстояний на весь проект */
    --space-3xs: 0.25rem;
    --space-2xs: 0.5rem;
    --space-xs: 0.75rem;
    --space-s: 1rem;
    --space-m: 1.5rem;
    --space-l: 2.5rem;
    --space-xl: 4rem;

    /* Полоса набора страницы и поля по краям окна */
    --page-measure: 64rem;
    --page-gutter: var(--space-m);
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --color-bg: #14161E;
      --color-text: #F3F5FE;
      --color-accent: #A9BCFF;
      --color-surface: #1E2233;
      --color-note: #FFB4A9;
      --color-footer-bg: #0B0C12;
      --color-footer-text: #F3F5FE;
    }
  }

  body {
    color: var(--color-text);
    background-color: var(--color-bg);
    font-family: var(--font-base);
    font-size: var(--text-base);
    line-height: var(--leading-text);
  }

  /* Полоса набора: ширина по направлению письма, свободное место
     поровну с обеих сторон строки */
  main {
    max-inline-size: var(--page-measure);
    margin-inline: auto;
    padding-inline: var(--page-gutter);
    padding-block: var(--space-l);
  }

  :where(header, footer) {
    padding-inline: var(--page-gutter);
    padding-block: var(--space-m);
  }

  /* Вертикальный ритм потока: интервал получает каждый сосед,
     кроме первого, поэтому лишних отступов по краям не возникает */
  :where(main, main section) > * + * {
    margin-block-start: var(--space-s);
  }

  /* Разделы отделены сильнее, чем блоки внутри раздела */
  main > section + section {
    margin-block-start: var(--space-xl);
  }

  figcaption {
    margin-block-start: var(--space-2xs);
  }

  /* Заголовки верхних уровней набраны акцентным шрифтом */
  :where(h1, h2) {
    font-family: var(--font-display);
  }

  /* Заголовки набраны плотнее текста и переносятся по смыслу */
  :where(h1, h2, h3) {
    line-height: var(--leading-tight);
    text-wrap: balance;
  }

  h1 {
    font-size: var(--text-xl);
  }

  h2 {
    font-size: var(--text-lg);
  }

  h3 {
    font-size: var(--text-md);
  }

  /* Мера строки ограничивает абзац, а не всю страницу */
  p {
    max-inline-size: var(--measure);
  }

  :where(ul, ol) {
    padding-inline-start: 1.5em;
  }

  /* Прописные без разрядки читаются хуже: интервал задан в em */
  figcaption {
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  /* Служебный текст мельче основного: em считается от кегля родителя */
  footer {
    font-size: 0.875em;
  }
}

@layer components {
  h1 {
    color: var(--color-accent);
  }

  main a {
    color: var(--color-accent);
  }

  header {
    background-image: linear-gradient(to bottom, var(--color-surface), var(--color-bg));
  }

  /* Вводный абзац: акцент по началу строки, а не слева */
  .lead {
    padding-block: var(--space-s);
    padding-inline: var(--space-m);
    border-inline-start: var(--space-3xs) solid var(--color-accent);
    background-color: var(--color-surface);
  }

  .note {
    padding-block: var(--space-2xs);
    padding-inline: var(--space-s);
    color: var(--color-note);
    background-color: color-mix(in oklab, var(--color-note) 8%, transparent);
  }

  footer {
    color: var(--color-footer-text);
    background-color: var(--color-footer-bg);
  }

  footer a {
    color: currentColor;
  }
}

@layer base {
  /* Контекст форматирования блока: раздел считает вынесенный блок
     своим, и обтекание не выходит за его нижнюю границу */
  ${sels.rootSel} {
    display: flow-root;
  }
}

@layer components {
  /* Доступное скрытие: элемент уходит с экрана, но остаётся
     в потоке документа и в дереве доступности. Содержимое
     обрезается, перенос строки запрещён, размер оставлен
     ненулевым – иначе часть браузеров пропускает элемент. */
  .visually-hidden {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  ${sels.listSel} {
    list-style: none;
    padding-inline-start: 0;
  }

  /* Пункты встают в строку: строчно-блочные элементы следуют
     друг за другом по направлению строки, как слова */
  ${sels.itemSel} {
    display: inline-block;
  }

  /* Строчный элемент размеров не принимает, и его отступы по
     блочной оси в раскладке не учитываются. Строчно-блочный
     принимает, поэтому у ссылки появляется область нажатия. */
  ${sels.linkSel} {
    display: inline-block;
    padding-block: var(--space-2xs);
    padding-inline: var(--space-xs);
  }

  /* Заметка на поле: вынесена из потока к концу строки,
     ширина ограничена, внешний отступ отделяет её от текста */
  .sidenote {
    float: inline-end;
    inline-size: 18rem;
    max-inline-size: 45%;
    margin-inline-start: var(--space-m);
    margin-block-end: var(--space-s);
    padding-block: var(--space-2xs);
    padding-inline: var(--space-s);
    border-inline-start: var(--space-3xs) solid var(--color-accent);
    background-color: var(--color-surface);
    font-size: 0.875em;
  }
}

@layer base {
  :root {
    /* Шкала скруглений: радиус задаётся ступенями, как кегль
       и интервал, а не подбирается у каждого блока заново */
    --radius-s: 0.375rem;
    --radius-m: 0.75rem;
    --radius-l: 1.5rem;

    /* Цвет тени отдельным токеном: он меняется вместе с темой */
    --shadow-color: #14161E;

    /* Шкала возвышения: один источник света, смещение только
       по блочной оси, два слоя дают мягкий край и глубину */
    --shadow-s: 0 1px 2px color-mix(in oklab, var(--shadow-color) 14%, transparent);
    --shadow-m: 0 2px 4px color-mix(in oklab, var(--shadow-color) 10%, transparent),
                0 8px 24px color-mix(in oklab, var(--shadow-color) 14%, transparent);
    --shadow-l: 0 4px 8px color-mix(in oklab, var(--shadow-color) 10%, transparent),
                0 16px 40px color-mix(in oklab, var(--shadow-color) 18%, transparent);
  }

  /* В тёмной теме тень той же плотности почти не видна: цвет
     берётся чёрный, плотность выше, а разницу поверхностей
     держит прежде всего фон, а не тень */
  @media (prefers-color-scheme: dark) {
    :root {
      --shadow-color: #000000;
      --shadow-s: 0 1px 2px color-mix(in oklab, var(--shadow-color) 40%, transparent);
      --shadow-m: 0 2px 4px color-mix(in oklab, var(--shadow-color) 32%, transparent),
                  0 8px 24px color-mix(in oklab, var(--shadow-color) 44%, transparent);
      --shadow-l: 0 4px 8px color-mix(in oklab, var(--shadow-color) 32%, transparent),
                  0 16px 40px color-mix(in oklab, var(--shadow-color) 52%, transparent);
    }
  }
}

@layer components {
  /* Медиа скруглено по шкале */
  :where(figure, video, iframe) {
    border-radius: var(--radius-m);
  }

  /* Скругление контейнера само по себе содержимое не обрезает:
     изображение остаётся прямоугольным, пока не задана обрезка.
     Значение clip обрезает, не делая блок прокручиваемым. */
  /* Ширину карточки задаёт рисунок, а не колонка текста */
  figure {
    inline-size: fit-content;
    max-inline-size: 100%;
    overflow: clip;
    background-color: var(--color-surface);
    box-shadow: var(--shadow-m);
  }

  figcaption {
    padding-block-end: var(--space-2xs);
    padding-inline: var(--space-s);
  }

  /* Тонкая тень отделяет шапку от содержимого страницы */
  header {
    box-shadow: var(--shadow-s);
  }

  .lead {
    border-radius: var(--radius-s);
  }

  /* Светлые иллюстрации на тёмной странице бьют по глазам:
     в тёмной теме их яркость и насыщенность приглушают */
  @media (prefers-color-scheme: dark) {
    main img {
      filter: brightness(0.85) saturate(0.9);
    }
  }
}
`;
}
