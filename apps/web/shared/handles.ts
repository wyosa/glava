// A handle is the address people make for their public page: glava.example.com/anna. It stands at the root, beside
// the pages of the app, so every rule here keeps the two apart. The form and the server ask the same function.

// Letters of one alphabet only: a Cyrillic «а» would make a second address that looks the same.
const SHAPE = /^[a-z][a-z\d]*(?:-[a-z\d]+)*$/
const HANDLE_MIN = 3
export const HANDLE_MAX = 30

// Pages the app has or may get, addresses of the server, and names that would pass for the library itself.
// A new page at the root goes here first: a test compares the list with app/pages and public.
const RESERVED = new Set(
   `about account accounts activity admin administrator all api app apps archive article articles assets audio auth author
   authors ban billing blog book bookmarks books catalog categories category chapters collection collections contact
   contacts cookies copyright dashboard data default delete demo dev devices docs download downloads edit editor email
   error errors event events explore export favicon feed feedback feeds file files find follow followers following friends
   genre genres glava group groups guest health help history home icon image images import inbox index info invite invites
   jobs join language legal library license link links list listen lists local localhost login logout mail manifest me
   media member members messages mobile moderator my new news notes notifications null oauth official offline owner page
   pages password payment people person player playlist policy press pricing privacy profile profiles providers public
   quotes random rating ratings read reader recent recommendations register reset reviews robots root rss rules sale
   search security series service session sessions settings setup share shelf shelves shop sign-in sign-out sign-up signin
   signout signup sitemap splash start static statistics stats status store subscribe support system tag tags team
   terms test top translators trends undefined unsubscribe update upload uploads user username users verify version
   web welcome widget worker www`.split(/\s+/),
)

// People type capitals, and an address is read out loud without them.
export const toHandle = (text: string): string => text.trim().toLowerCase()

// handleProblem tells the person why a handle cannot be theirs; an empty answer means it can.
export function handleProblem(handle: string): string {
   if (handle.length < HANDLE_MIN || handle.length > HANDLE_MAX) {
      return `В ссылке должно быть от ${HANDLE_MIN} до ${HANDLE_MAX} символов`
   }
   if (!SHAPE.test(handle)) {
      return 'Подходят латинские буквы, цифры и одиночный дефис между ними. Первой идёт буква'
   }
   return RESERVED.has(handle) ? 'Эта ссылка нужна самому приложению. Выберите другую' : ''
}
