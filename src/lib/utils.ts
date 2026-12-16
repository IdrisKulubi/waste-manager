import { createCn } from "cn/config"

/**
 * Class-name merging (clsx + tailwind-merge). It must know our type-scale
 * names (DESIGN.md §4.2); otherwise `text-subhead` is taken for a colour and
 * wipes out classes such as `text-primary-foreground`.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["display", "title-1", "title-2", "title-3", "body", "callout", "subhead", "footnote", "caption"] },
      ],
    },
  },
})
