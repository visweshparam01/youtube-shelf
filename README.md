# My YouTube shelf

YouTube videos, kept as books on a shelf. Anyone with the link can browse it. Only you can change it, with a passcode.

It is a separate site from the reading shelf, with its own database. Nothing is shared between the two.

## Put it online (about 10 minutes, free)

You need a GitHub account and a Vercel account.

1. **Put the code on GitHub.** On github.com choose New repository, name it `youtube-shelf`, and leave every "add a file" option off. Then, in Windows PowerShell:

   ```powershell
   cd $HOME\Downloads
   Expand-Archive youtube-shelf.zip -DestinationPath .
   cd youtube-shelf
   git init
   git add .
   git commit -m "My YouTube shelf"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/youtube-shelf.git
   git push -u origin main
   ```

   Change `YOUR-NAME` to your GitHub name.
2. **Import it into Vercel.** Choose Add New, then Project, and import `youtube-shelf`. Leave every setting as it is and deploy. The site opens with an empty shelf and a note that it is read-only.
3. **Add its own database.** In this project open Storage, choose Create Database, then Neon, and pick the Free plan. Keep the suggested region and settings, and connect it to this project for all environments. Vercel adds the connection details itself. Don't connect the reading shelf's Upstash database here.
4. **Set your passcode.** Open Settings, then Environment Variables. Add one named `SHELF_PASSCODE`. Its value is your passcode: at least 8 characters, and not one you use elsewhere.
5. **Redeploy.** Open Deployments, then the menu on the latest one, then Redeploy. Steps 3 and 4 only take effect after this.

Open your site and choose "Unlock editing". The note about being read-only should be gone. The site makes its own tables the first time it opens.

Menu names in GitHub and Vercel can change a little over time.

## The shelf and the library

- Each category has **10 places** on the shelf, for videos you haven't watched. They go to the newest added, counted by each video's first category. Everything else waits in the **library**.
- Watch or delete a video and the next one in line moves up by itself.
- A **watched** video stays for 7 more days without using a place, then moves to the library.
- An **urgent** video is always on the shelf for 7 days and doesn't use a place.
- With no filter you see only the shelf. Choose a category or Urgent, or search, to see the library too. Library books are slightly dimmed.

## Use it

- **Add one video:** Add videos, One link. Paste it, and the title, channel, category and intensity fill themselves in. Change anything before you save.
- **Add many:** Add videos, A list. See the formats below. You see what will be added before anything changes.
- **Sort many:** videos the site couldn't place go under "Not sorted". Choose it, press "Sort these videos", tick some and press a category.
- **Your own categories:** type one in the add form. It gets a colour, a cover and a filter button, and stays as long as a book uses it. A book can have up to 3 categories. The first sets its colour and its place.
- **On a book's card:** mark it watched, mark it urgent, switch between Chill and Deep, edit it or delete it. After deleting you have a few seconds to undo. Later lists won't bring it back, but adding its link by hand will.
- **Surprise me** picks only from the shelf, never the library, and follows the filters you have on.
- **Browse:** drag the shelf, or turn the mouse wheel over it. Books are shuffled on every visit.
- **Backup:** Add videos, A list, Download a backup. To restore, choose that file in the same place.
- **Without 3D graphics** you get a flat shelf that works the same way. If your device is set to reduce motion, books open without flying.

## What a list can look like

Up to 3,000 videos at a time, in any of these forms:

- links or video IDs, one on each line
- `Title | Channel | URL`, one on each line. The title may contain `|` itself.
- a CSV file whose first column is a video ID, such as a playlist from Google Takeout. If the second column has the date you saved it, that becomes its added date.
- JSON, on its own or inside a chat reply:

```json
[
  {
    "title": "How Zepto makes money",
    "channel": "Think School",
    "categories": "Business, Growth & Marketing; Podcasts",
    "intensity": "deep",
    "link": "https://www.youtube.com/watch?v=XXXXXXXXXXX"
  }
]
```

Only `link` is required. Separate categories with `;`, because some names contain commas. Missing titles are looked up. Private and deleted videos are listed under "Couldn't read" and don't stop the rest. A list never marks anything urgent.

## Teach it your channels

The sorting words are in `lib/categorizer.js`: channel names first, then words in the title. Add a channel or word to the right list and push the change.

## Good to know

- Watched marks and notes are visible to visitors.
- The free database sleeps after a few minutes without use, so the first visit of the day can take a second longer. It keeps its data.
- YouTube's free lookup gives only the title and channel, so the shelf doesn't show a video's length, date or views.
- If you change the passcode, redeploy. Every unlocked browser is then locked again.
- `/api/shelf?format=text` shows the shelf as a plain list.
