// Invented systems, each showing something different, then real ones drawn from the files in their public repositories.
// The real ones show the main links, not every one. A third value marks them.
export const EXAMPLES = {
  shop: ['Online shop', `flowchart LR
  user[Customer] --> web[Web shop]
  web -->|place order| api[Orders API]
  api -->|save| db[(Orders)]
  api -->|charge card| pay[Payment provider]
  api -.->|order placed| q[[Events]]
  q --> mail[Email]
  q --> stock[Stock service]

  %% clay: pay = bank`],
  assistant: ['AI assistant', `flowchart LR
  user[User] -->|question| app[Chat app]
  subgraph back [Back end]
    api[Chat API] <-->|find documents| store[(Documents)]
    api <-->|remember| cache[Redis cache]
  end
  app --> api
  api -->|prompt| llm[Language model]
  llm -->|answer| app`],
  photos: ['Photo upload', `flowchart TB
  phone[Mobile app] -->|sign in| auth[Login]
  phone -->|upload| gate[Upload service]
  gate --> files[File storage]
  gate --> jobs[[Jobs]]
  night[Nightly timer] -.->|clean up| jobs
  jobs --> resize[Resize worker]
  resize --> ok{Safe photo?}
  ok -->|yes| cdn[CDN]
  ok -->|no| admin[Admin]`],
  weather: ['Weather site', `architecture-beta
  group cloud(cloud)[Cloud]
  service visitor(internet)[Visitor]
  service site(server)[Weather site] in cloud
  service api(server)[Forecast API] in cloud
  service db(database)[Forecasts] in cloud
  service maps(disk)[Map images] in cloud

  visitor:R -[open page]-> L:site
  site:R -[ask]-> L:api
  api:R <-[read]-> L:db
  api:R <-[fetch map]-> L:maps

  %% clay: visitor = person`],
  boutique: ['Online Boutique', `%% Main parts of https://github.com/GoogleCloudPlatform/microservices-demo
flowchart LR
  user[Shopper] --> web[Frontend]
  web -->|show ads| ads[Ad service]
  web -->|suggest| rec[Recommender]
  rec -->|look up| cat[Product catalog]
  web -->|add item| cart[Cart service]
  cart -->|save cart| redis[(Redis)]
  web -->|place order| out[Checkout service]
  out -->|get cart| cart
  out -->|convert| cur[Currency service]
  out -->|charge card| pay[Payment service]
  out -->|ship it| ship[Shipping service]
  out -->|confirm| mail[Email service]

  %% clay: user = person
  %% clay: cat = bucket
  %% clay: pay = bank
  %% clay: mail = mailbox`, true],
  eshop: ['eShop (.NET)', `%% Main parts of https://github.com/dotnet/eShop
flowchart LR
  web[Web app] -->|sign in| id[Identity API]
  web -->|add to basket| basket[Basket API]
  web -->|browse| catalog[Catalog API]
  web -->|order| order[Ordering API]
  phone[Mobile app] --> bff[Mobile BFF]
  bff --> catalog & order
  basket --> redis[(Redis)]
  catalog --> catdb[(Catalog DB)]
  order --> orddb[(Ordering DB)]
  order <-->|events| bus[[Event bus]]
  bus <-->|events| pay[Payment processor]
  bus <-->|events| proc[Order processor]
  bus -->|events| hooks[Webhooks API]

  %% clay: id = lock
  %% clay: bff = service
  %% clay: pay = bank`, true],
  supabase: ['Supabase', `%% Main parts of https://github.com/supabase/supabase (self-hosted with Docker)
architecture-beta
  group services(cloud)[Services]
  service app(internet)[Your app]
  service gate(server)[API gateway]
  service auth(server)[Auth] in services
  service rest(server)[REST API] in services
  service live(server)[Realtime] in services
  service store(disk)[Storage] in services
  service edge(server)[Edge functions] in services
  service img(server)[Image proxy]
  service db(database)[Postgres]

  app:R --> L:gate
  gate:R -[sign in]-> L:auth
  auth:R --> L:db
  gate:R -[query]-> L:rest
  rest:R --> L:db
  gate:R -[subscribe]-> L:live
  live:R --> L:db
  gate:R -[upload]-> L:store
  store:R --> L:db
  store:R -[resize]-> L:img
  gate:R -[run code]-> L:edge
  edge:R --> L:db

  %% clay: app = screen
  %% clay: live = clock`, true],
  immich: ['Immich photos', `%% Main parts of https://github.com/immich-app/immich
flowchart LR
  subgraph clients [Clients]
    phone[Mobile app]
    web[Web app]
    cli[Command line]
  end
  phone -->|back up photos| api[Immich server]
  web -->|browse| api
  cli -->|bulk upload| api
  api -->|keep originals| disk[File storage]
  api -->|save details| db[(Postgres)]
  api -->|queue a job| jobs[[Redis jobs]]
  jobs -->|next job| work[Background worker]
  work <-->|find faces| ml[Machine learning]
  work -->|save results| db
  work -->|thumbnails| disk

  %% clay: ml = robot
  %% clay: cli = screen`, true],
  argocd: ['Argo CD', `%% Main parts of https://github.com/argoproj/argo-cd
flowchart LR
  web[Web UI] & cli[Command line] --> api[API server]
  api -->|sign in| dex[Dex login]
  api <-->|cached state| redis[(Redis cache)]
  api -->|change app| kube[Kubernetes API]
  sets[ApplicationSet controller] -->|make apps| kube
  ctrl[Application controller] <-->|wanted state?| repo[Repo server]
  repo -->|fetch| git[Git repository]
  ctrl <-->|live state?| kube
  ctrl -->|sync| kube

  %% clay: cli = screen
  %% clay: git = bucket
  %% clay: kube = cloud
  %% clay: ctrl = robot`, true],
  claymation: ['claymation draw page', `%% How the drawing page of https://github.com/fournarin/claymation works, read from its source.
%% No agent and no AI: it all runs in the browser. Click a framed box to look inside it.
flowchart LR
  you[You] -->|draw a line| ink
  subgraph paper [Crayon sheet]
    ink[Ink canvas] -->|a finished line| thin[Point thinner]
    thin -->|a few dozen points| wait[[Waiting lines]]
    wait -->|the hand lifts| rest[Rest timer]
    rest -->|time is up| meet[Line grouper]
  end
  meet -->|lines of one creature| fill
  subgraph mend [Line mender]
    fill[Colour filler] -->|lines in their true colour| sort{Line sorter}
    sort -->|open lines and scribbles| cells[Ink grid]
    cells -->|gaps closed| trace[Outline tracer]
    trace -->|the body| limbs[Limb cutter]
  end
  limbs -->|a body and its limbs| recipe[[Recipe]]
  recipe -->|one step at a time| tidy & marks
  subgraph doodle [Doodle]
    tidy[Line tidier] -->|an even line| swell[Shape maker]
    face[Face maker]
    marks[Finger marks]
    bend[Bender]
  end
  swell -->|a cushion or a coil| bumps
  subgraph kit [Clay kit]
    bumps[Hand-made bumps] -->|a shape with lumps| carve[Sculptor]
    carve -->|a coil or a ready-made piece| comp
    subgraph wasm [Wasm sculptor]
      comp[Shape compiler] -->|a tiny wasm module| coarse[Coarse grid]
      coarse -->|cells near the surface| fine[Fine grid]
      fine -->|where the surface is| nets[Surface nets]
      nets -->|points and normals| shade[Crease shadows]
    end
    shade -->|a mesh| carve
    carve -->|a mesh| skin[Clay material]
  end
  skin -->|a lump of clay| face
  face -->|a creature at rest| bend
  subgraph life [Alive]
    acts[(Exposure sheets)] -->|a row for each pose| pose[Pose stepper]
    idle[Idle habits] -->|a blink, a look around| pose
  end
  pose -->|a new pose| bend
  bend -->|a clay creature| scene
  subgraph stage [Stage]
    clock[Frame clock] -->|a new frame is due| scene[Scene poser]
    scene -->|everything in place| camera[Camera]
    late[Frame timer] -->|fewer pixels when frames run late| camera
    camera -->|a picture| screen[Page canvas]
  end
  you -->|a press or a pull| recipe
  box[Sticker box] -->|eyes, a hat| recipe
  marks -->|dents that stay| bend
  recipe -->|every change| pack
  subgraph link [Share link]
    pack[Byte packer] -->|three bytes for a point| letters[Text coder]
    letters -->|letters and digits| address[Page address]
  end
  recipe -->|the same steps| job
  subgraph film [Film maker]
    job[Sculpting worker] -->|ready-made clay| set[Set builder]
    set -->|a scene| studio[Studio stage]
    studio -->|each frame, shot once| encoder[Video encoder]
    studio -->|where feet come down| thup[Footstep sounds]
    encoder -->|pictures| muxer[MP4 muxer]
    thup -->|a sound track| muxer
  end

  %% clay: paper, mend, doodle, kit, wasm, life, stage, link, film = closed
  %% clay: you = person
  %% clay: box = bucket
  %% clay: stage = clock`, true],
};
