"""Dalvik assembly matching MainActivity.java and ReaderClient.java, for an SDK-less build."""
from dex import Dex

def build():
    dex=Dex()
    def cls(name): return 'L'+name+';'
    act,client=map(cls,['android/app/Activity','android/webkit/WebViewClient'])
    main,reader=map(cls,['kr/studynote/hansik/MainActivity','kr/studynote/hansik/ReaderClient'])
    web,settings,request,response=map(cls,['android/webkit/WebView','android/webkit/WebSettings','android/webkit/WebResourceRequest','android/webkit/WebResourceResponse'])
    ctx,view,win,bundle,assets,intent,uri=map(cls,['android/content/Context','android/view/View','android/view/Window','android/os/Bundle','android/content/res/AssetManager','android/content/Intent','android/net/Uri'])
    string,stream,bytesin,url,http,connection,exc=map(cls,['java/lang/String','java/io/InputStream','java/io/ByteArrayInputStream','java/net/URL','java/net/HttpURLConnection','java/net/URLConnection','java/lang/Exception'])
    dex.add_class(main,act);dex.add_class(reader,client)
    netfield=dex.field(main,'web',web)
    V,Z,I='V','Z','I'
    method=dex.method
    def call(kind,c,n,ret,args,regs): return 'call',kind,method(c,n,ret,*args),regs
    def init(c,args,regs): return call('direct',c,'<init>',V,args,regs)
    def virtual(c,n,ret,args,regs):return call('virtual',c,n,ret,args,regs)
    def stat(c,n,ret,args,regs):return call('static',c,n,ret,args,regs)
    def interface(c,n,ret,args,regs):return call('interface',c,n,ret,args,regs)
    def s(reg,t):return ('string',reg,t)
    for c,base in ((main,act),(reader,client)):
        dex.body(method(c,'<init>',V),0x10001,1,[init(base,[],[0]),('returnv',)])
    asset_base='https://appassets.androidplatform.net/ui/'
    paper_base='https://appassets.androidplatform.net/paper/'
    dex.body(method(main,'onCreate',V,bundle),4,8,[
        call('super',act,'onCreate',V,[bundle],[6,7]),
        virtual(act,'getWindow',win,[],[6]),('object',0),('const',1,0xfff8f6ef),
        virtual(win,'setStatusBarColor',V,[I],[0,1]),virtual(win,'setNavigationBarColor',V,[I],[0,1]),
        virtual(win,'getDecorView',view,[],[0]),('object',0),('short',1,0x2010),
        virtual(view,'setSystemUiVisibility',V,[I],[0,1]),
        ('new',0,web),init(web,[ctx],[0,6]),('put',0,6,netfield),
        virtual(web,'getSettings',settings,[],[0]),('object',1),('lit',2,1),
        virtual(settings,'setJavaScriptEnabled',V,[Z],[1,2]),virtual(settings,'setDomStorageEnabled',V,[Z],[1,2]),
        ('lit',2,0),virtual(settings,'setAllowFileAccess',V,[Z],[1,2]),virtual(settings,'setAllowContentAccess',V,[Z],[1,2]),
        ('new',1,reader),init(reader,[],[1]),virtual(web,'setWebViewClient',V,[client],[0,1]),
        virtual(act,'setContentView',V,[view],[6,0]),s(1,asset_base+'index.html'),virtual(web,'loadUrl',V,[string],[0,1]),('returnv',)
    ])
    dex.body(method(main,'onBackPressed',V),1,3,[
        ('get',0,2,netfield),virtual(web,'canGoBack',Z,[],[0]),('result',1),
        ('ifeq0',1,'exit'),virtual(web,'goBack',V,[],[0]),('returnv',),('label','exit'),
        call('super',act,'onBackPressed',V,[],[2]),('returnv',)])
    dex.body(method(reader,'text',response,string,stream),10,4,[
        ('new',0,response),s(1,'UTF-8'),init(response,[string,string,stream],[0,2,1,3]),('returno',0)])
    def empty(): return stat(reader,'empty',response,[],[])
    def respond():return stat(reader,'text',response,[string,stream],[1,2])
    dex.body(method(reader,'empty',response),10,4,[
        ('lit',0,0),('array',0,0,'[B'),('new',2,bytesin),init(bytesin,['[B'],[2,0]),s(1,'text/plain'),respond(),('object',0),('returno',0)])
    # v9=this, v10=WebView, v11=request. All branch targets are instruction boundaries.
    dex.body(method(reader,'shouldInterceptRequest',response,web,request),1,12,[
        ('label','try'),interface(request,'getUrl',uri,[],[11]),('object',0),virtual(uri,'toString',string,[],[0]),('object',0),
        s(1,asset_base),virtual(string,'startsWith',Z,[string],[0,1]),('result',2),('ifeq0',2,'paper'),
        ('short',2,len(asset_base)),virtual(string,'substring',string,[I],[0,2]),('object',0),
        s(1,r'(index\.html|style\.css|catalog\.js|reader\.js|app\.js|core\.js|study-cases\.js|foundations\.js|basics\.js|staples\.js|sides\.js|vegetables\.js|ranked\.js)'),virtual(string,'matches',Z,[string],[0,1]),('result',2),('ifeq0',2,'deny'),
        s(1,'.html'),virtual(string,'endsWith',Z,[string],[0,1]),('result',2),('ifeq0',2,'css'),s(1,'text/html'),('go','asset'),
        ('label','css'),s(1,'.css'),virtual(string,'endsWith',Z,[string],[0,1]),('result',2),('ifeq0',2,'js'),s(1,'text/css'),('go','asset'),
        ('label','js'),s(1,'application/javascript'),
        ('label','asset'),virtual(view,'getContext',ctx,[],[10]),('object',2),virtual(ctx,'getAssets',assets,[],[2]),('object',2),
        virtual(assets,'open',stream,[string],[2,0]),('object',2),respond(),('object',3),('returno',3),
        ('label','paper'),s(1,paper_base),virtual(string,'startsWith',Z,[string],[0,1]),('result',2),('ifeq0',2,'deny'),
        ('short',2,len(paper_base)),virtual(string,'substring',string,[I],[0,2]),('object',0),s(1,r'20(0[4-9]|1[0-6])-[01][0-9]-[0-3][0-9]'),
        virtual(string,'matches',Z,[string],[0,1]),('result',2),('ifeq0',2,'deny'),
        s(1,'https://www.cookpass.life/exams/'),virtual(string,'concat',string,[string],[1,0]),('object',1),
        ('new',2,url),init(url,[string],[2,1]),virtual(url,'openConnection',connection,[],[2]),('object',2),('cast',2,http),
        ('lit',3,0),virtual(http,'setInstanceFollowRedirects',V,[Z],[2,3]),
        ('short',3,9000),virtual(connection,'setConnectTimeout',V,[I],[2,3]),
        ('short',3,15000),virtual(connection,'setReadTimeout',V,[I],[2,3]),
        s(0,'User-Agent'),s(1,'HansikNote/1.3 (personal exam reader)'),virtual(connection,'setRequestProperty',V,[string,string],[2,0,1]),
        s(0,'Accept'),s(1,'text/html'),virtual(connection,'setRequestProperty',V,[string,string],[2,0,1]),
        virtual(http,'getResponseCode',I,[],[2]),('result',3),('short',4,200),('ifne',3,4,'disconnect'),
        virtual(connection,'getInputStream',stream,[],[2]),('object',2),s(1,'text/plain'),respond(),('object',0),('returno',0),
        ('label','disconnect'),virtual(http,'disconnect',V,[],[2]),
        ('label','end'),('label','deny'),empty(),('object',0),('returno',0),
        ('label','err'),('except',0),('go','deny')],[('try','end',exc,'err')])
    dex.body(method(reader,'shouldOverrideUrlLoading',Z,web,request),1,9,[
        interface(request,'getUrl',uri,[],[8]),('object',0),virtual(uri,'toString',string,[],[0]),('object',1),
        s(2,asset_base+'index.html'),virtual(string,'startsWith',Z,[string],[1,2]),('result',3),('ifeq0',3,'external'),('lit',0,0),('return',0),
        ('label','external'),interface(request,'isForMainFrame',Z,[],[8]),('result',3),('ifeq0',3,'done'),
        s(2,r'https://(www\.cookpass\.life|www\.comcbt\.com|www\.q-net\.or\.kr)/.*'),virtual(string,'matches',Z,[string],[1,2]),('result',3),('ifeq0',3,'done'),
        ('label','try'),virtual(view,'getContext',ctx,[],[7]),('object',3),('new',1,intent),s(2,'android.intent.action.VIEW'),
        init(intent,[string,uri],[1,2,0]),virtual(ctx,'startActivity',V,[intent],[3,1]),
        ('label','end'),('label','done'),('lit',0,1),('return',0),('label','err'),('except',0),('go','done')],[('try','end',exc,'err')])
    return dex.build()
