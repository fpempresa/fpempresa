/** Un usuario de empresa o de centro no puede cambiar el correo de un compañero, solo el suyo. **/
/** Antes se podía cambiar el correo de cualquier usuario de la misma empresa o del mismo centro. Como la contraseña se recupera con el correo, **/
/** bastaba con ponerle uno propio y validarlo para quedarse con su cuenta. Además, el compañero dejaba de poder entrar. **/

UPDATE sec_ace SET conditionalExpression='(arguments.originalEntity.empresa.idEmpresa==identity.empresa.idEmpresa) && (arguments.entity.empresa?.idEmpresa==identity.empresa.idEmpresa) && ((arguments.originalEntity.idIdentity==identity.idIdentity) || (arguments.originalEntity.email==arguments.entity.email))'
WHERE aceType='Allow' AND idPermission=22 AND idIdentity=34 AND secureResourceRegExp='.*BusinessProcess.Usuario.update';

UPDATE sec_ace SET conditionalExpression='(arguments.originalEntity.centro.idCentro==identity.centro.idCentro) && ((arguments.originalEntity.idIdentity==identity.idIdentity) || (arguments.originalEntity.email==arguments.entity.email))'
WHERE aceType='Allow' AND idPermission=22 AND idIdentity=33 AND secureResourceRegExp='.*BusinessProcess.Usuario.update';
