(function(root){
  'use strict';
  root.examSubscribe = function(topic,onChange) {
    if (!topic || !root.PME_SUPABASE_URL || !root.PME_PUBLIC_KEY || !root.WebSocket) return ()=>{};
    const endpoint=new URL('/realtime/v1/websocket',root.PME_SUPABASE_URL);
    endpoint.protocol=endpoint.protocol==='https:'?'wss:':'ws:';
    endpoint.searchParams.set('apikey',root.PME_PUBLIC_KEY);
    endpoint.searchParams.set('vsn','1.0.0');
    const channel='realtime:'+topic;
    let socket, heartbeat, retry, closed=false, sequence=0;
    function send(topic,event,payload) {
      if (socket?.readyState===1) socket.send(JSON.stringify({topic,event,payload,ref:String(++sequence)}));
    }
    function connect() {
      socket=new WebSocket(endpoint);
      socket.onopen=()=>{
        send(channel,'phx_join',{config:{broadcast:{self:false},private:false}});
        heartbeat=setInterval(()=>send('phoenix','heartbeat',{}),25000);
      };
      socket.onmessage=(event)=>{
        try {
          const message=JSON.parse(event.data);
          if (message.topic===channel&&message.event==='broadcast'&&message.payload.event==='changed') onChange();
        } catch {}
      };
      socket.onclose=()=>{
        clearInterval(heartbeat);
        if (!closed) retry=setTimeout(connect,5000);
      };
    }
    connect();
    return ()=>{
      closed=true;
      clearTimeout(retry);
      clearInterval(heartbeat);
      socket?.close();
    };
  };
})(window);
