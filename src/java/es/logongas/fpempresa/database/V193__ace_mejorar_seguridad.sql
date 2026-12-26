/** Un usuario de empresa no puede cambiar la empresa de un usuario. Antes solo se comprobaba la empresa original pero no la nueva **/
UPDATE sec_ace SET conditionalExpression='(arguments.originalEntity.empresa.idEmpresa==identity.empresa.idEmpresa) && (arguments.entity.empresa?.idEmpresa==identity.empresa.idEmpresa)'
WHERE aceType='Allow' AND idPermission=22 AND idIdentity=34 AND secureResourceRegExp='.*BusinessProcess.Usuario.update';

/** Motivo: evitar que se inyecten ofertas en otra empresa. **/
/** El ACE de Oferta.insert ya impide crear ofertas para otra empresa, pero se podía esquivar creando la oferta **/
/** en la empresa propia y cambiándole después la empresa con un update. La oferta aparecía entonces publicada a nombre **/
/** de una empresa que no la había creado. **/
/** No era una fuga de datos: quien cambiaba la oferta de empresa ya podía leerla. Es un problema de integridad. **/

/** Un usuario de empresa no puede pasar una oferta a otra empresa. Antes solo se comprobaba la empresa original pero no la nueva **/
UPDATE sec_ace SET conditionalExpression='(arguments.originalEntity.empresa.idEmpresa==identity.empresa.idEmpresa) && (arguments.entity.empresa?.idEmpresa==identity.empresa.idEmpresa)'
WHERE aceType='Allow' AND idPermission=22 AND idIdentity=34 AND secureResourceRegExp='.*BusinessProcess.Oferta.update';

/** Un usuario de centro solo puede pasar una oferta a otra empresa de su mismo centro. Antes solo se comprobaba el centro de la empresa original pero no el de la nueva **/
UPDATE sec_ace SET conditionalExpression='(arguments.originalEntity.empresa.centro.idCentro==identity.centro.idCentro) && (arguments.entity.empresa?.centro?.idCentro==identity.centro.idCentro)'
WHERE aceType='Allow' AND idPermission=22 AND idIdentity=33 AND secureResourceRegExp='.*BusinessProcess.Oferta.update';


/** Un titulado no puede reasignar una entrada de su currículum (formación, experiencia o idioma) a OTRO titulado. **/
/** Antes el ACE de update solo comprobaba el titulado del registro original, pero no el del registro nuevo, **/
/** así que, cambiando "titulado" en el JSON del PUT, se podía mover un registro propio al currículum de otra persona. **/
/** No era una fuga de datos: solo se pueden mover registros propios. Es un problema de integridad (ensuciar el CV ajeno). **/

UPDATE sec_ace SET conditionalExpression='(arguments.originalEntity.titulado.idTitulado==identity.titulado.idTitulado) && (arguments.entity.titulado?.idTitulado==identity.titulado.idTitulado)'
WHERE aceType='Allow' AND idPermission=22 AND idIdentity=32 AND secureResourceRegExp='.*BusinessProcess.FormacionAcademica.update';

UPDATE sec_ace SET conditionalExpression='(arguments.originalEntity.titulado.idTitulado==identity.titulado.idTitulado) && (arguments.entity.titulado?.idTitulado==identity.titulado.idTitulado)'
WHERE aceType='Allow' AND idPermission=22 AND idIdentity=32 AND secureResourceRegExp='.*BusinessProcess.ExperienciaLaboral.update';

UPDATE sec_ace SET conditionalExpression='(arguments.originalEntity.titulado.idTitulado==identity.titulado.idTitulado) && (arguments.entity.titulado?.idTitulado==identity.titulado.idTitulado)'
WHERE aceType='Allow' AND idPermission=22 AND idIdentity=32 AND secureResourceRegExp='.*BusinessProcess.TituloIdioma.update';


/** Un usuario de empresa no puede leer un usuario que no tiene empresa (titulados, profesores, administradores o usuarios de empresa recién registrados). **/
/** Antes ya se denegaba pero con un error 500, al ser null la empresa del usuario leído. También se deniega si es el que lee quien aun no tiene empresa. **/
UPDATE sec_ace SET conditionalExpression='(arguments.result.empresa==null) || (identity.empresa==null) || (arguments.result.empresa.idEmpresa!=identity.empresa.idEmpresa)'
WHERE aceType='Deny' AND idPermission=23 AND idIdentity=34 AND secureResourceRegExp='.*BusinessProcess.Usuario.read';
