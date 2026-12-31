/** Un usuario de centro que no está aceptado (por ejemplo, porque su centro lo ha rechazado) no puede hacer nada con los datos del centro. **/
/** Puede entrar en la aplicación para elegir otro centro y conserva el que tenía, así que no basta con comprobar que el centro sea el suyo. **/
/** Se deniega con prioridad -20 para que se compruebe antes que los "Allow" del grupo GCentros (33). **/
/** No se deniega lo que hace falta para poder elegir centro: los "schema", listar los centros, leerse a uno mismo, cambiar de centro y cambiar la contraseña propia. **/
/** Si se añade un "Allow" nuevo a GCentros, hay que añadir también su "Deny" en la misma migración. **/

INSERT INTO `sec_ace`
(`aceType`, `idPermission`, `ididentity`, `secureResourceRegExp`, `conditionalScript`, `conditionalExpression`, `priority`, `description`) VALUES
('Deny', 22, 33, '.*BusinessProcess.Centro.(read|update)', NULL, 'identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO', -20, NULL),
('Deny', 22, 33, '.*BusinessProcess.Usuario.(pageableSearch|update|updateEstadoUsuario|importarTitulados)', NULL, 'identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO', -20, NULL),
('Deny', 22, 33, '.*BusinessProcess.Usuario.read', NULL, '(identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO) && (arguments.id!=identity.idIdentity)', -20, NULL),
('Deny', 22, 33, '.*BusinessProcess.Usuario.delete', NULL, '(identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO) && (arguments.entity.idIdentity!=identity.idIdentity)', -20, NULL),
('Deny', 22, 33, '.*BusinessProcess.Titulado.importarTitulados', NULL, 'identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO', -20, NULL),
('Deny', 22, 33, '.*BusinessProcess.CertificadoTitulo.(create|insert|update|delete|read|pageableSearch)', NULL, 'identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO', -20, NULL),
('Deny', 22, 33, '.*BusinessProcess.Empresa.(create|insert|update|delete|read|pageableSearch)', NULL, 'identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO', -20, NULL),
('Deny', 22, 33, '.*BusinessProcess.Oferta.(create|insert|update|delete|read|pageableSearch)', NULL, 'identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO', -20, NULL),
('Deny', 22, 33, '.*BusinessProcess.Candidato.(read|getNumCandidatosOferta|getCandidatosOferta|getFotoCandidato)', NULL, 'identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO', -20, NULL),
('Deny', 22, 33, 'EstadisticasBusinessProcess.getEstadisticasCentro', NULL, 'identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO', -20, NULL),
('Deny', 22, 33, 'DownloadBusinessProcess.(getHojaCalculoOfertasCentro|getHojaCalculoEmpresasCentro|getHojaCalculoUsuariosTituladosCentro)', NULL, 'identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO', -20, NULL),
('Deny', 22, 33, 'CertificadoBusinessProcess.(getCertificadosAnyoCentro|getCertificadosCicloCentro|getCertificadosTituloCentro|certificarTituloCentro)', NULL, 'identity.estadoUsuario!=T(es.logongas.fpempresa.modelo.comun.usuario.EstadoUsuario).ACEPTADO', -20, NULL);
