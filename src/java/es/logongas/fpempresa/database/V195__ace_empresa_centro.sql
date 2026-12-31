/** Un usuario de empresa no puede cambiar el centro de su empresa. **/
UPDATE sec_ace SET conditionalExpression='(arguments.originalEntity.idEmpresa==identity.empresa.idEmpresa) && (arguments.originalEntity.centro?.idCentro==arguments.entity.centro?.idCentro)'
WHERE aceType='Allow' AND idPermission=22 AND idIdentity=34 AND secureResourceRegExp='.*BusinessProcess.Empresa.update';

/** Un usuario de empresa tampoco puede crear su empresa ya asignada a un centro. **/
UPDATE sec_ace SET conditionalExpression='(identity.empresa==null) && (arguments.entity.centro==null)'
WHERE aceType='Allow' AND idPermission=22 AND idIdentity=34 AND secureResourceRegExp='.*BusinessProcess.Empresa.insert';
