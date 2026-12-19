// JavaScript for Automation on macOS. No changes to the Photos library.
function run(args) {
  const title = args[0], directory = args[1]
  if (!title || !directory) throw Error("Supply the exact album name and a private export folder.")
  const photos = Application('Photos')
  // A Photos title may contain trailing spaces. Never guess between two albums.
  let albums = photos.albums.whose({name: title})().filter(a => a.name() === title)
  if (!albums.length) {
    const key = title.trim()
    albums = photos.albums.whose({name:{_contains:key}})().filter(a => a.name().trim() === key)
  }
  if (albums.length !== 1) throw Error("Use a unique album name visible in Photos on this Mac, or use a folder.")
  function pad(n) {return ('0'+n).slice(-2)}
  const collection = albums[0].mediaItems
  // Discovery uses bulk album queries. No image export during the scan.
  if (args[2] === 'scan') {
    const year = Number(args[3])
    const ids = collection.id(), dates = collection.date(), names = collection.filename()
    const points = collection.location(), favorites = collection.favorite()
    const after = collection.id()
    if (![dates,names,points,favorites,after].every(a=>a.length===ids.length) ||
        ids.some((id,i)=>!id || id!==after[i])) throw Error('Album changed during scan or incomplete metadata. Retry or use a folder.')
    const rows=[]
    for(let i=0;i<ids.length;i++){
      const d=dates[i],loc=points[i]
      if (!/\.(heic|heif|jpeg|jpg|png|webp)$/i.test(names[i]) ||
          !d || !isFinite(d.getTime()) || d.getFullYear()!==year) continue
      const when=[year,pad(d.getMonth()+1),pad(d.getDate())].join(':')+' '+
           [pad(d.getHours()),pad(d.getMinutes()),pad(d.getSeconds())].join(':')
      const point=Array.isArray(loc)&&loc.length===2&&loc.every(v=>typeof v==='number'&&isFinite(v)) ? loc : null
      rows.push({id:ids[i],when,point,favorite:favorites[i]===true})
    }
    return JSON.stringify(rows)
  }
  if (args[2] === 'export') {
    // Private references arrive over stdin, never in the process argument list.
    ObjC.import('Foundation')
    const raw=$.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile
    const requested=JSON.parse(ObjC.unwrap($.NSString.alloc.initWithDataEncoding(raw,$.NSUTF8StringEncoding)))
    if (!Array.isArray(requested)||!requested.length||requested.length>10) throw Error('Invalid export batch.')
    const ids=collection.id()
    const positions=requested.map(id=>ids.indexOf(id))
    if (positions.some(i=>i<0)) throw Error('Selection no longer in the named album. Scan again.')
    const selected=collection()
    for (let i=0;i<positions.length;i++){
      const item=selected[positions[i]]
      if (item.id()!==requested[i]) throw Error('Album changed. Stop and review again.')
      photos.export([item],{to:Path(directory+'/'+(i+1)),usingOriginals:false})
    }
    return JSON.stringify({count:requested.length})
  }
  if(args.length!==2) throw Error("Unknown photos request.")
  const selected = albums[0].mediaItems()
  if (selected.length < 5 || selected.length > 70) throw Error("Choose an album containing 5–70 selected photos.")
  if (selected.some(item => /\.(mov|mp4|m4v|avi|mpg|3gp)$/i.test(item.filename())))
    throw Error('This album contains videos. Choose only your stills in a regular album or folder.')
  const result = []
  for (let i=0; i<selected.length; i++) {
    const item = selected[i], row = {}
    try {
      const loc = item.location()
      if (loc && loc.length === 2 && loc.every(x => typeof x === 'number' && isFinite(x)))
        row.point = loc
    } catch (_) {} // Fall back to the exported file's metadata.
    try {
      const date = item.date()
      if (date && isFinite(date.getTime()))
        row.when = [date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join(':')+' '+
          [pad(date.getHours()),pad(date.getMinutes()),pad(date.getSeconds())].join(':')
    } catch (_) {}
    photos.export([item], {to: Path(directory+'/'+(i+1)), usingOriginals:false})
    result.push(row)
  }
  return JSON.stringify(result)
}
