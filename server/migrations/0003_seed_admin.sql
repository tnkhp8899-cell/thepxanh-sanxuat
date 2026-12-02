-- Tài khoản quản trị (CMS) "admin". Mật khẩu chỉ lưu dạng băm PBKDF2 (không có mật khẩu thô). Sinh bởi scripts/seed-admin.mjs.
INSERT OR IGNORE INTO tenants(id,name,created_at) VALUES('dn-thepxanh','Thép Xanh',1796226984143);
INSERT OR IGNORE INTO counters(tenant_id,seq) VALUES('dn-thepxanh',1);
INSERT OR IGNORE INTO rows(tenant_id,coll,id,data,updated_at,deleted,seq) VALUES('dn-thepxanh','tenants','dn-thepxanh','{"id":"dn-thepxanh","tenantId":"dn-thepxanh","name":"Thép Xanh","plan":"pro","createdAt":"2026-12-02","updatedAt":1796226984143,"profile":{"legalName":"","shortName":"THÉP XANH","taxCode":"","address":"","phone":"","email":"","bankAccount":"","bankName":"","director":"","chiefAccountant":"","cashier":"","branches":[]}}',1796226984143,0,1);
INSERT INTO users(id,tenant_id,phone,pw,name,role,active,updated_at) VALUES('u-admin','dn-thepxanh','admin','pbkdf2$5000$WelZTIP4dM8oXEjT3IO5zQ==$qokseJA219MLzrm4sj5AweQ0xk/1arf0V2nKChGJ8zU=','Quản trị hệ thống','owner',1,1796226984143)
  ON CONFLICT(id) DO UPDATE SET pw=excluded.pw, updated_at=excluded.updated_at;
