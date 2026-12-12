# Reading editions and sources

The personal package contains the existing full copy of *Trading and Exchanges* and excerpts for seven other titles. The public source package contains no book files. The hosted build prepares the linked samples and chapters for the in-app reader. Keep the original notices and review distribution rights before sharing any edition.

| Title | Personal edition | Full edition or access options |
| --- | --- | --- |
| The Pyramid Principle | 40-page course excerpt | [Author](https://www.barbaraminto.com/textbook) · [Publisher](https://www.pearson.com/en-gb/subject-catalog/p/the-pyramid-principle/P200000015259/9781292763255) |
| The Staff Engineer’s Path | 36-page sample | [O’Reilly](https://www.oreilly.com/library/view/the-staff-engineers/9781098118723/) |
| Good Strategy Bad Strategy | 17-page sample | [Publisher](https://www.penguinrandomhouse.com/books/208668/good-strategy-bad-strategy-by-richard-rumelt/) · [Library](https://www.overdrive.com/media/525312/good-strategy-bad-strategy) |
| The Software Engineer’s Guidebook | 21-page author sample | [Author’s digital editions](https://www.engguidebook.com/) |
| Designing Data-Intensive Applications | 145 pages covering chapters 3, 5 and 8, plus the opening sample | [Author’s purchase options](https://dataintensive.net/buy.html) |
| The Engineering Executive’s Primer | 37-page sample | [O’Reilly](https://www.oreilly.com/library/view/the-engineering-executives/9781098149475/) · [Author’s early drafts](https://lethain.com/eng-execs-primer/) |
| Thinking in Systems | 10-page sample | [Library](https://www.overdrive.com/media/1970343/thinking-in-systems) |
| Trading and Exchanges | 657-page local edition | [Oxford Academic](https://academic.oup.com/book/52292) |

## Excerpt sources

- [pyramid-principle-preview.pdf](https://leeds-faculty.colorado.edu/dahe7472/Minto%201987%20Pyramid%20Principle%20Chap%201-4.pdf)
- [thinking-in-systems-preview.pdf](https://www.iseesystems.com/store/books/thinking-in-systems/preview.pdf)
- [designing-data-intensive-applications-chapters.pdf](https://www.scylladb.com/wp-content/uploads/ScyllaDB-Designing-Data-Intensive-Applications.pdf)
- [staff-engineers-path-preview.pdf](https://api.pageplace.de/preview/DT0400.9781098118709_A49444966/preview-9781098118709_A49444966.pdf)
- [good-strategy-bad-strategy-preview.pdf](https://profilebooks.com/wp-content/uploads/wpallimport/files/PDFs/9781847657466_preview.pdf)
- [software-engineers-guidebook-preview.pdf](https://pragmaticurl.com/book-sample) · [Author’s Look Inside page](https://www.engguidebook.com/)
- [designing-data-intensive-applications-preview.pdf](https://api.pageplace.de/preview/DT0400.9781491903117_A29629813/preview-9781491903117_A29629813.pdf)
- [engineering-executives-primer-preview.pdf](https://api.pageplace.de/preview/DT0400.9781098149451_A49445116/preview-9781098149451_A49445116.pdf)
- [trading-and-exchanges-preview.pdf](https://api.pageplace.de/preview/DT0400.9780199726547_A24395270/preview-9780199726547_A24395270.pdf)

## Supplying books for the whole app

At build time, Fieldnotes checks `public/books/` for the eight slugs in `src/readings.ts`. An unlocked `<slug>.pdf` is a full edition and takes priority over `<slug>-preview.pdf`. For example, `staff-engineers-path.pdf` enables **Read book**. Keep the original filenames for the supplied samples. Rebuild after changing files.

The app reads bundled PDFs from the same origin. The offline installer requests the selected PDF for each title in the background. Storage limits can prevent large files from being cached. The server must have the PDF at build time. For a hosted edition, include only files cleared for the deployment audience, for example by copying them from private build storage into `public/books/` before running `npm run build`. The local `private/` folder is never used as a book source.


## Preparing public previews

On Vercel, `npm run build` downloads only the nine public readings in `src/readings.ts`. For a local reproduction use `FIELDNOTES_PREPARE_READINGS=1 npm run build` from a clean source checkout. The build creates one WebP per page under `public/reading-cache/`. The resulting files are accessible to anyone who can reach the site. They stay out of Git and the source ZIP. The prepared edition trades extra build time and about 109 MB of static assets for a much smaller first request.

The preview generator never reads the personal library or browser imports. These use PDF.js on the device. Both paths preserve the original page layout.

If a source is unavailable during preparation, its button uses the live reader. Set `FIELDNOTES_PREPARE_READINGS=0` on a fresh deployment to use the live reader for all online samples. Always check that the selected material is cleared for the deployment audience.
