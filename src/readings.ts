type Access = {
  slug: string;
  sample: string;
  sampleRotation?: number;
  pages: number;
  selection?: string;
  links: [string, string][];
};
export const access: Access[] = [
  {
    slug: "pyramid-principle",
    sample:
      "https://leeds-faculty.colorado.edu/dahe7472/Minto%201987%20Pyramid%20Principle%20Chap%201-4.pdf",
    pages: 40,
    sampleRotation: 90,
    links: [
      ["Author’s overview", "https://www.barbaraminto.com/textbook"],
      [
        "Pearson",
        "https://www.pearson.com/en-gb/subject-catalog/p/the-pyramid-principle/P200000015259/9781292763255",
      ],
    ],
  },
  {
    slug: "staff-engineers-path",
    sample:
      "https://api.pageplace.de/preview/DT0400.9781098118709_A49444966/preview-9781098118709_A49444966.pdf",
    pages: 36,
    links: [
      [
        "O’Reilly",
        "https://www.oreilly.com/library/view/the-staff-engineers/9781098118723/",
      ],
    ],
  },
  {
    slug: "good-strategy-bad-strategy",
    sample:
      "https://profilebooks.com/wp-content/uploads/wpallimport/files/PDFs/9781847657466_preview.pdf",
    pages: 17,
    links: [
      [
        "Publisher",
        "https://www.penguinrandomhouse.com/books/208668/good-strategy-bad-strategy-by-richard-rumelt/",
      ],
    ],
  },
  {
    slug: "software-engineers-guidebook",
    sample:
      "https://drive.usercontent.google.com/download?id=1zi5ovnup4gjYlQOoN5WP-W68BlMq0tQS&export=download",
    pages: 21,
    links: [["Buy PDF", "https://gergelyorosz.gumroad.com/l/engguidebook"]],
  },
  {
    slug: "designing-data-intensive-applications",
    selection:
      "https://www.scylladb.com/wp-content/uploads/ScyllaDB-Designing-Data-Intensive-Applications.pdf",
    sample:
      "https://api.pageplace.de/preview/DT0400.9781491903117_A29629813/preview-9781491903117_A29629813.pdf",
    pages: 62,
    links: [["PDF editions", "https://dataintensive.net/buy.html"]],
  },
  {
    slug: "engineering-executives-primer",
    sample:
      "https://api.pageplace.de/preview/DT0400.9781098149451_A49445116/preview-9781098149451_A49445116.pdf",
    pages: 37,
    links: [
      ["Author’s drafts", "https://lethain.com/tags/executive/"],
      [
        "O’Reilly",
        "https://www.oreilly.com/library/view/the-engineering-executives/9781098149475/",
      ],
    ],
  },
  {
    slug: "thinking-in-systems",
    sample:
      "https://www.iseesystems.com/store/books/thinking-in-systems/preview.pdf",
    pages: 10,
    links: [
      [
        "Publisher",
        "https://www.chelseagreen.com/product/thinking-in-systems/",
      ],
      [
        "Google Books",
        "https://books.google.com/books?id=CpbLAgAAQBAJ&printsec=frontcover",
      ],
    ],
  },
  {
    slug: "trading-and-exchanges",
    sample:
      "https://api.pageplace.de/preview/DT0400.9780199726547_A24395270/preview-9780199726547_A24395270.pdf",
    pages: 66,
    links: [["Oxford Academic", "https://academic.oup.com/book/52292"]],
  },
];
