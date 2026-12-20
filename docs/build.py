from docx import Document
from docx.shared import Inches,Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
d=Document()
s=d.sections[0]
s.page_width=Inches(8.5);s.page_height=Inches(11)
s.left_margin=s.right_margin=s.top_margin=s.bottom_margin=Inches(1)
for k,n in [('Normal',12),('Title',19),('Heading 1',15),('Heading 2',13),('Header',10),('Footer',10),('Caption',10)]:
 st=d.styles[k]
 st.font.name='Times New Roman';st.font.size=Pt(n);st.font.color.rgb=RGBColor(0,0,0)
 if k in ('Title','Heading 1','Heading 2'):st.font.bold=True
 for a in ['asciiTheme','hAnsiTheme','eastAsiaTheme','cstheme']:st.element.rPr.rFonts.attrib.pop(qn('w:'+a),None)
 f=st.paragraph_format;f.space_after=Pt(6);f.space_before=Pt(12 if 'Heading' in k else 0);f.line_spacing=1.1
s.header.paragraphs[0].text='INKWELL     /     PROJECT DOCUMENTATION'
foot=s.footer.paragraphs[0];foot.alignment=2;foot.add_run('Inkwell   •   ')
x=OxmlElement('w:fldSimple');x.set(qn('w:instr'),'PAGE');foot._p.append(x)
p=d.add_paragraph
def h(t):d.add_heading(t,2)
def page(t):
 a=d.add_heading(t,1);a.paragraph_format.page_break_before=True
def grid(rows,w=1.65):
 t=d.add_table(rows=0,cols=2);t.autofit=False;t.style='Light Shading Accent 1'
 for i,v in enumerate([w,6.5-w]):t.columns[i].width=Inches(v)
 for i,row in enumerate(rows):
  r=t.add_row()
  for j,txt in enumerate(row):
   c=r.cells[j];c.width=t.columns[j].width;a=c.paragraphs[0];a.paragraph_format.space_before=Pt(4);a.paragraph_format.space_after=Pt(4)
   b=a.add_run(txt);b.font.name='Times New Roman';b.font.size=Pt(11);b.bold=not i or not j
  if not i:r._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))
def cmds(*lines):
 a=p();a.paragraph_format.left_indent=Inches(.2);a.add_run('\n'.join(lines)).bold=True
d.add_heading('Inkwell project guide for React and MongoDB',0)
p('Inkwell lets readers browse articles without an account. Writers submit original work to an editor, who can publish it or return it with a note. The same application manages the public site, editorial queue and publication settings.')
d.add_picture('docs/homepage.png',width=Inches(6.45))
p('Figure 1. The desktop homepage groups a lead story, supporting headlines and more reading under a dated masthead. The sample edition uses the project’s own articles.', 'Caption')
h('Where to start')
grid([('Your task','Go to'),('Run the site','Page 2. Restart this workspace or install a fresh copy.'),('Publish an article','Page 3. Register, submit, review and revise.'),('Maintain the site','Page 4. Find routes, server actions and database models.'),('Prepare for launch','Page 5. Configure services, security, advertising and deployment.'),('Verify a release','Page 6. Run checks, interpret results and resolve common issues.')])
page('1. Installation and local access')
h('Restart the existing Windows workspace')
p('Open PowerShell in D:\\New folder. The local .env file and .mongo/data directory belong to this development installation. Skip any process already running. In the first terminal, start MongoDB and keep the terminal open.')
cmds('npm.cmd run db:local')
p('In a second terminal in the same folder, start the development server.')
cmds('npm.cmd run dev')
p('Open http://127.0.0.1:3142/login. For owner access, use ADMIN_EMAIL and ADMIN_PASSWORD from the local .env file. Keep those values private. Changing the seed password later does not reset an existing account.')
h('Install a fresh copy')
p('Install Node.js 24 and npm. Use MongoDB Atlas or a replica set. From the extracted project root, copy .env.example to .env and configure the values below.')
grid([('Setting','Development value'),('DATABASE_URL','MongoDB replica set URI. For the local helper, keep the example value.'),('SITE_URL','Exact browser origin, normally http://localhost:3000, without a trailing slash.'),('ADMIN_EMAIL and ADMIN_PASSWORD','An owner email and a unique password of at least 12 characters.'),('DEMO and SAMPLES','Set both to true only for a private demo. Sample data includes nine articles and three writers.')],2)
p('Run npm ci first. For a local database, launch npm run db:local in a separate terminal before db:push. The first launch downloads MongoDB.')
cmds('npm ci','npx prisma generate','npm run db:push','npm run seed','npm run dev')
p('Open SITE_URL. Confirm that the homepage loads and the owner can reach /admin. Use db:push to synchronize indexes. Review index changes before applying them to a live database.')
page('2. Writing, reviewing and publishing')
h('Reader access')
p('Use the homepage topics, /trending or /search to find published articles. The Date filter accepts YYYY, YYYY-MM or YYYY-MM-DD. Each article links to its author and category. Copy the link or share it through X or WhatsApp.')
h('Submit a story as a writer')
for t in ['Open /login and choose Become a writer. Enter your name, email and password. Your dashboard opens automatically. No email confirmation is required.','Select New blog post. Enter the title once. Start body sections with H2, use H3 for subsections and H4 for deeper sections. Check the live SEO panel before submitting.','Choose a category and optional subcategory or series. Add an excerpt, tags and image descriptions. Keep the meta title within 60 characters and the description within 160.','Save a draft to continue later. When ready, preview the article, confirm originality and choose Submit for Review. Track its status under My posts.']:p(t,'List Number')
h('Review decisions')
grid([('Status','Who can act and what happens next'),('Draft','The writer may edit, delete or submit the post. It remains private.'),('Pending Review','Open /admin/posts and select Review. The writer cannot change the submission while the editor reviews it.'),('Rejected','The admin must enter a note. The writer selects View feedback, edits the post and resubmits it for review.'),('Published','Approve & Publish makes the article public and eligible for the sitemap. The admin can feature it on the homepage.')])
h('Example of useful feedback')
p('“The paragraph about transport savings gives a percentage without a source. Please add the original invoice comparison or remove the figure, then resubmit.”')
p('After approval, open the article in a signed-out browser. Check its title, byline, cover description and sharing link. Confirm that the article URL appears in /sitemap.xml.')
page('3. Architecture and data model')
p('Express renders React pages on the server. Vite bundles the browser controls and TipTap editor. Express handles form submissions and uploads. Prisma writes to MongoDB. Tailwind and the project stylesheets control layout and typography.')
h('Where to make changes')
grid([('File or directory','Responsibility'),('app/page.tsx','Public pages, route selection, article markup, metadata, related stories and advertising slots.'),('server.tsx and http.ts','Express routes, request cookies, /api/action and /api/upload.'),('app/layout.tsx','Shared navigation, local fonts, footer and configured scripts. Homepage styling lives in app/edition.css.'),('app/panel.tsx','Writer dashboard, review queue, accounts, taxonomy, pages, SEO settings, media and messages.'),('app/client.tsx','TipTap tools, image dialogs, live checks, previews and copy-link controls.'),('app/actions.ts and lib.ts','Authentication, permissions, HTML filtering, uploads, status changes and database helpers.'),('prisma/','MongoDB schema, indexes and seed records. Review schema changes here before deployment.')],1.95)
h('How records connect')
p('A User can own many Post and Media records. Each Post has one author and one Category. A category can have a parent. A post can belong to one Series and carry multiple Tags. Publication time determines the order of parts in a series.')
p('Token stores hashed session and email keys with expiry times. Limit tracks request counts. Page stores editable policy and contact content. Settings holds scripts, advertising configuration and crawler instructions. Message and Subscriber support the inbox and weekly digest.')
h('What happens when an article opens')
p('The /blog/[slug] route looks up a published post, its category, series and author. It filters the saved HTML, assigns section anchors and generates a contents list. It emits Article, Person and BreadcrumbList structured data. Page loads increment the view count, so trending totals include repeat visits.')
page('4. Deployment and publication settings')
h('Connect external services')
grid([('Service','Configuration and acceptance check'),('Email','Set SMTP_URL and MAIL_FROM. Verify delivery of password reset links to a test mailbox.'),('Turnstile','Set TURNSTILE_SITE_KEY and TURNSTILE_SECRET for the deployment hostname. Test login, signup and contact submission.'),('S3 or R2','Set S3_ENDPOINT, S3_BUCKET, S3_REGION, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY. Set a public HTTPS MEDIA_URL. Upload an image and confirm WebP delivery.'),('Reverse proxy','Serve HTTPS and preserve Host and Origin. Enable TRUST_PROXY only if the proxy replaces X-Real-IP and blocks direct requests. Otherwise the rate limit is shared across visitors.')])
h('Build and release')
p('Set SITE_URL to the public origin. Set DEMO and SAMPLES to false. Use a new production database, run npm run db:push and seed once, then remove the bootstrap credentials from the running service. Back up the database and object bucket.')
cmds('npm run build','npm start')
p('The Dockerfile provides a container alternative. The README includes build, database setup and startup commands. Keep .env, local database files and development logs out of images and source control.')
h('Configure search and advertising')
p('In Admin → Static pages, replace the sample ownership, contact, privacy, terms and disclaimer text. Review consent requirements before enabling third-party scripts. Restrict script editing to a trusted owner.')
p('In SEO & AdSense, add the publisher script and ads.txt record, then enable each placement with its slot ID. Disabled slots disappear in production. Check /ads.txt, /robots.txt and /sitemap.xml directly. The validation label checks record syntax only.')
p('The project’s preparation target is an HTTPS .com or .in domain, clear navigation and 15–25 original articles of at least 800 words. Verify ownership in Search Console and submit the sitemap there. These steps do not guarantee approval.')
page('5. Testing and troubleshooting')
h('Reproduce the local checks')
p('Use Chrome and a disposable sample database. Confirm that SITE_URL points to the running local server. For the authentication test, run the demo server with its output redirected to dev.log. That log contains temporary email links. Keep it private.')
cmds('node --env-file=.env tests/auth.mjs','node --env-file=.env tests/check.mjs','npx tsc --noEmit')
p('The authentication test exercises signup, automatic sign-in, reset and login. The browser test uses temporary sessions to inspect public pages and admin screens, reject and revise a test story, publish it and check the sitemap.')
h('Migration verification')
grid([('Check','Result'),('Data transfer','Verified 4 accounts, 9 articles, 12 categories, 9 tags, 1 series, 5 static pages and site settings.'),('Browser workflow','Login, reset, review, revision, publishing and sitemap checks passed.')])
p('Retest Lighthouse after deployment. The browser checks covered 390, 768 and 1440 pixel widths. Live email, Turnstile, storage, advertisements and Docker deployment still need staging tests.')
h('Common problems')
grid([('Symptom','First check'),('Invalid origin','Match SITE_URL to the exact scheme, host and port. Restart the server after changing .env.'),('No reset link','In development, inspect the terminal. In production, check SMTP credentials and the verified sender.'),('Upload fails','Use JPEG, PNG or WebP with alt text, at most 8 MB and 32 megapixels. Check bucket permissions and MEDIA_URL.'),('Prisma DLL locked','Stop the Windows Node process using the project, run npx prisma generate and restart the server.')])
h('Outstanding release work')
p('The recorded npm audit reported four high-severity findings through Prisma CLI dependencies. Recheck the lockfile, test a compatible upgrade and rerun the browser suite before launch. Schedule digest.mjs weekly only after testing email delivery. The --send option sends real messages and does not deduplicate retries.')
d.core_properties.title='Inkwell project guide for React and MongoDB'
d.save('docs/Inkwell-React.docx')
