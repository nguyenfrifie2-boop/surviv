// ===== NETWORK.JS =====
class Network {
  constructor() {
    this.peer = null;
    this.conn = null;
    this.isHost = false;
    this.roomCode = null;
    this.connected = false;
    this.peerReady = false;
    this.onMessageCallback = null;
    this.onConnectedCallback = null;
    this.onDisconnectedCallback = null;
    this._msgQueue = [];
  }

  generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  _peerConfig() {
    return {
      debug: 1,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:global.relay.metered.ca:80' },
          { urls: 'turn:global.relay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
          { urls: 'turn:global.relay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
        ]
      }
    };
  }

  createRoom(onReady, onError) {
    this.isHost = true;
    this.roomCode = this.generateRoomCode();
    const peerId = 'surviv2p-' + this.roomCode;

    if (typeof Peer === 'undefined') {
      if (onError) onError('PeerJS chưa tải được (chế độ Offline)');
      return this.roomCode;
    }

    try {
      this.peer = new Peer(peerId, this._peerConfig());
    } catch (e) {
      if (onError) onError(e.message);
      return this.roomCode;
    }

    this.peer.on('open', (id) => {
      this.peerReady = true;
      console.log('Host peer opened:', id);
      if (onReady) onReady(this.roomCode);
    });

    this.peer.on('connection', (conn) => {
      if (this.conn && this.conn.open) {
        conn.close();
        return;
      }
      this.conn = conn;
      this._setupConn(conn);
    });

    this.peer.on('error', (err) => {
      console.warn('Peer host error:', err);
      if (err.type === 'unavailable-id') {
        this.peer.destroy();
        this.createRoom(onReady, onError);
        return;
      }
      if (onError) onError(err.type || 'Lỗi kết nối P2P');
    });

    return this.roomCode;
  }

  joinRoom(code, onConnected, onError) {
    this.isHost = false;
    this.roomCode = code.trim().toUpperCase();
    const peerId = 'surviv2p-' + this.roomCode;

    if (typeof Peer === 'undefined') {
      if (onError) onError('Không thể tải thư viện PeerJS. Kiểm tra kết nối mạng!');
      return;
    }

    let settled = false;
    const timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true;
        if (onError) onError('Hết thời gian kết nối. Hãy kiểm tra lại mã phòng hoặc mạng.');
        this.disconnect();
      }
    }, 12000);

    try {
      this.peer = new Peer(null, this._peerConfig());
    } catch (e) {
      clearTimeout(timeoutId);
      if (onError) onError(e.message);
      return;
    }

    this.peer.on('open', () => {
      const conn = this.peer.connect(peerId, { reliable: true, serialization: 'json' });
      this.conn = conn;
      this._setupConn(conn, () => {
        if (!settled) {
          settled = true;
          clearTimeout(timeoutId);
          if (onConnected) onConnected();
        }
      });
    });

    this.peer.on('error', (err) => {
      console.warn('Peer join error:', err);
      if (!settled) {
        settled = true;
        clearTimeout(timeoutId);
        const msg = err.type === 'peer-unavailable'
          ? `Không tìm thấy phòng "${this.roomCode}".`
          : `Lỗi kết nối: ${err.type || err.message}`;
        if (onError) onError(msg);
      }
    });
  }

  _setupConn(conn, onConnected) {
    conn.on('open', () => {
      this.connected = true;
      console.log('P2P DataConnection opened');
      if (onConnected) onConnected();
      if (this.onConnectedCallback) this.onConnectedCallback();
      while (this._msgQueue.length > 0) {
        this._send(this._msgQueue.shift());
      }
    });

    conn.on('data', (data) => {
      if (this.onMessageCallback) this.onMessageCallback(data);
    });

    conn.on('close', () => {
      this.connected = false;
      if (this.onDisconnectedCallback) this.onDisconnectedCallback();
    });

    conn.on('error', (err) => {
      console.warn('DataConnection error:', err);
    });
  }

  send(msg) {
    if (this.connected && this.conn && this.conn.open) {
      this._send(msg);
    } else if (this.isHost && this.peerReady && !this.connected) {
      // Drop transient updates while waiting for player 2
    } else {
      this._msgQueue.push(msg);
      if (this._msgQueue.length > 50) this._msgQueue.shift();
    }
  }

  _send(msg) {
    try {
      this.conn.send(msg);
    } catch (e) {
      console.warn('Send failed:', e);
    }
  }

  onMessage(cb) { this.onMessageCallback = cb; }
  onConnected(cb) { this.onConnectedCallback = cb; }
  onDisconnected(cb) { this.onDisconnectedCallback = cb; }

  disconnect() {
    try { if (this.conn) this.conn.close(); } catch (_) {}
    try { if (this.peer) this.peer.destroy(); } catch (_) {}
    this.connected = false;
    this.peerReady = false;
  }
}
